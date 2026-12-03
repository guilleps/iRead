package com.project.iread_back.flow;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import com.project.iread_back.support.AuthClient;
import com.project.iread_back.support.IntegrationTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Recorrido completo contra la base de datos de Docker (docker compose up -d):
 * docente crea y abre una historia, un estudiante la responde y el docente ve los resultados.
 */
@IntegrationTest
class StoryFlowIntegrationTest {

    private static final String TEACHER = AuthClient.header();

    @TempDir
    static Path mediaDir;

    @DynamicPropertySource
    static void mediaProperties(DynamicPropertyRegistry registry) {
        registry.add("app.media.storage-dir", () -> mediaDir.toString());
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AuthClient auth;

    @Test
    void teacherCreatesStoryAndStudentAnswersIt() throws Exception {
        String teacherId = registerTeacher();
        String otherTeacherId = registerTeacher();
        String accessWord = "zorro-" + UUID.randomUUID().toString().substring(0, 8);

        // Portada subida por el docente
        String cover = mvc.perform(multipart("/api/media").file(image()).header(TEACHER, teacherId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("IMAGE"))
                .andReturn().getResponse().getContentAsString();
        Integer coverId = JsonPath.read(cover, "$.id");
        String coverKey = Path.of(JsonPath.<String>read(cover, "$.url")).getFileName().toString();
        assertThat(mediaDir.resolve(coverKey)).exists();

        // Crear historia
        String story = json(mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storyBody(accessWord, coverId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.questions", hasSize(2)))
                .andExpect(jsonPath("$.questions[0].options[0].correct").value(true))
                .andExpect(jsonPath("$.open").value(false)));
        Integer storyId = JsonPath.read(story, "$.id");

        // Otro docente no puede verla
        mvc.perform(get("/api/stories/" + storyId).header(TEACHER, otherTeacherId))
                .andExpect(status().isNotFound());

        // Aún no iniciada: el estudiante espera, pero todavía no puede empezar
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accessWord\":\"" + accessWord + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(false));
        mvc.perform(post("/api/student/stories/" + accessWord + "/attempts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"Ana Torres\"}"))
                .andExpect(status().isGone());

        mvc.perform(post("/api/stories/" + storyId + "/start").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(true));

        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accessWord\":\"" + accessWord.toUpperCase() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(true))
                .andExpect(jsonPath("$.questionCount").value(2));

        // El estudiante empieza: recibe la historia sin respuestas correctas
        String attempt = json(mvc.perform(post("/api/student/stories/" + accessWord + "/attempts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"Ana Torres\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.story.questions[0].options[0].correct").value(nullValue())));
        Integer attemptId = JsonPath.read(attempt, "$.attemptId");
        List<Integer> questionIds = JsonPath.read(attempt, "$.story.questions[*].id");
        Integer rightOption = JsonPath.read(story, "$.questions[0].options[0].id");

        // Acierta la primera y deja la segunda sin responder
        String finishBody = """
                {"answers":[{"questionId":%d,"optionId":%d}],
                 "consultedWords":[{"word":"madriguera","count":2}]}
                """.formatted(questionIds.getFirst(), rightOption);
        mvc.perform(post("/api/student/stories/" + accessWord + "/attempts/" + attemptId + "/finish")
                        .contentType(MediaType.APPLICATION_JSON).content(finishBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correctCount").value(1))
                .andExpect(jsonPath("$.incorrectCount").value(1))
                .andExpect(jsonPath("$.score").value(10.0));

        mvc.perform(post("/api/student/stories/" + accessWord + "/attempts/" + attemptId + "/finish")
                        .contentType(MediaType.APPLICATION_JSON).content(finishBody))
                .andExpect(status().isConflict());

        // El docente cierra y ve los resultados
        mvc.perform(post("/api/stories/" + storyId + "/close").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(false))
                .andExpect(jsonPath("$.totalStudents").value(1))
                .andExpect(jsonPath("$.averageScore").value(10.0))
                .andExpect(jsonPath("$.students[0].studentName").value("Ana Torres"))
                .andExpect(jsonPath("$.mostConsultedWords[0].word").value("madriguera"));

        // Ya cerrada: el código deja de servir
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accessWord\":\"" + accessWord + "\"}"))
                .andExpect(status().isGone());

        mvc.perform(get("/api/stories").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentCount").value(1))
                .andExpect(jsonPath("$[0].coverUrl").isNotEmpty());

        // Con respuestas registradas ya no se puede editar el contenido
        mvc.perform(put("/api/stories/" + storyId).header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storyBody(accessWord, coverId)))
                .andExpect(status().isConflict());

        // La portada está en uso
        mvc.perform(delete("/api/media/" + coverId).header(TEACHER, teacherId))
                .andExpect(status().isConflict());

        // Eliminar la historia borra intentos y la portada (registro y archivo)
        mvc.perform(delete("/api/stories/" + storyId).header(TEACHER, teacherId))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/stories/" + storyId).header(TEACHER, teacherId))
                .andExpect(status().isNotFound());
        assertThat(mediaDir.resolve(coverKey)).doesNotExist();
    }

    @Test
    void storyValidationRejectsInconsistentContent() throws Exception {
        String teacherId = registerTeacher();
        String body = """
                {"title":"Mala","accessWord":"mala-%s","mode":"VIDEOS","durationHours":72,
                 "questions":[{"questionText":"¿?","options":[{"text":"A","correct":true},{"text":"B","correct":true}]}]}
                """.formatted(UUID.randomUUID().toString().substring(0, 8));

        mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.durationHours").exists())
                .andExpect(jsonPath("$.errors.questions").exists())
                .andExpect(jsonPath("$.errors['questions[0].singleCorrectOption']").exists());

    }

    @Test
    void imageCannotBeUsedInAVideoStory() throws Exception {
        String teacherId = registerTeacher();
        Integer imageId = JsonPath.read(json(mvc.perform(multipart("/api/media").file(image())
                .header(TEACHER, teacherId))), "$.id");
        String body = """
                {"title":"Videos","accessWord":"video-%s","mode":"VIDEOS","durationHours":2,
                 "questions":[%s,%s]}
                """.formatted(UUID.randomUUID().toString().substring(0, 8),
                question(imageId), question(imageId));

        mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El archivo " + imageId + " debe ser de tipo VIDEO"));
    }

    @Test
    void changingTheProfilePhotoDeletesThePreviousFile() throws Exception {
        String teacherId = registerTeacher();
        String first = json(mvc.perform(multipart("/api/media").file(image()).header(TEACHER, teacherId)));
        Integer firstId = JsonPath.read(first, "$.id");
        String firstKey = Path.of(JsonPath.<String>read(first, "$.url")).getFileName().toString();
        Integer secondId = JsonPath.read(json(mvc.perform(multipart("/api/media").file(image())
                .header(TEACHER, teacherId))), "$.id");

        mvc.perform(put("/api/teachers/me").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profile(firstId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoMediaId").value(firstId))
                .andExpect(jsonPath("$.photoUrl").isNotEmpty());

        // En uso como foto de perfil: no se puede descartar
        mvc.perform(delete("/api/media/" + firstId).header(TEACHER, teacherId))
                .andExpect(status().isConflict());

        // Al reemplazarla, la anterior se borra (registro y archivo)
        mvc.perform(put("/api/teachers/me").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profile(secondId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoMediaId").value(secondId));
        mvc.perform(delete("/api/media/" + firstId).header(TEACHER, teacherId))
                .andExpect(status().isNotFound());
        assertThat(mediaDir.resolve(firstKey)).doesNotExist();

        // Al quitarla también
        mvc.perform(put("/api/teachers/me").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profile(null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").value(nullValue()));
        mvc.perform(delete("/api/media/" + secondId).header(TEACHER, teacherId))
                .andExpect(status().isNotFound());
    }

    @Test
    void profilePhotoMustBeAnImageOfTheTeacher() throws Exception {
        String owner = registerTeacher();
        String other = registerTeacher();
        Integer photoId = JsonPath.read(json(mvc.perform(multipart("/api/media").file(image())
                .header(TEACHER, owner))), "$.id");

        mvc.perform(put("/api/teachers/me").header(TEACHER, other)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profile(photoId)))
                .andExpect(status().isNotFound());
    }

    private static String profile(Integer photoMediaId) {
        return """
                {"name":"Elena","surname":"Pérez","independent":true,"photoMediaId":%s}
                """.formatted(photoMediaId);
    }

    private String registerTeacher() throws Exception {
        return auth.registerAndGetBearer();
    }

    private static String storyBody(String accessWord, Integer coverId) {
        return """
                {"title":"El zorro y la luna","accessWord":"%s","mode":"IMAGES","coverMediaId":%d,
                 "durationHours":24,"questions":[%s,%s]}
                """.formatted(accessWord, coverId, question(null), question(null));
    }

    private static String question(Integer mediaId) {
        return """
                {"questionText":"¿Dónde vive el zorro?","mediaId":%s,
                 "options":[{"text":"En el bosque","correct":true},{"text":"En el mar"}],
                 "vocabulary":[{"word":"madriguera","meaning":"Cueva donde viven algunos animales"}]}
                """.formatted(mediaId);
    }

    private static MockMultipartFile image() throws Exception {
        return new MockMultipartFile("file", "portada.png", "image/png",
                Files.readAllBytes(Path.of("src/test/resources/portada.png")));
    }

    private static String json(ResultActions result) throws Exception {
        return result.andReturn().getResponse().getContentAsString();
    }
}
