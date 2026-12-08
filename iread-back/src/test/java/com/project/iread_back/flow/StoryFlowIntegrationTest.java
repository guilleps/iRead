package com.project.iread_back.flow;

import com.jayway.jsonpath.JsonPath;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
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

import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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

        // Portada subida por el docente
        String cover = mvc.perform(multipart("/api/media").file(image()).header(TEACHER, teacherId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("IMAGE"))
                .andReturn().getResponse().getContentAsString();
        Integer coverId = JsonPath.read(cover, "$.id");
        String coverKey = Path.of(JsonPath.<String>read(cover, "$.url")).getFileName().toString();
        assertThat(mediaDir.resolve(coverKey)).exists();

        // Crear historia: todavía sin código
        String story = json(mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storyBody(coverId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.questions", hasSize(2)))
                .andExpect(jsonPath("$.questions[0].options[0].correct").value(true))
                .andExpect(jsonPath("$.status").value("NOT_STARTED"))
                .andExpect(jsonPath("$.accessCode").value(nullValue()))
                .andExpect(jsonPath("$.open").value(false)));
        Integer storyId = JsonPath.read(story, "$.id");
        List<Integer> questionIds = JsonPath.read(story, "$.questions[*].id");
        Integer rightOption = JsonPath.read(story, "$.questions[0].options[0].id");
        Integer wrongOption = JsonPath.read(story, "$.questions[0].options[1].id");

        // Otro docente no puede verla
        mvc.perform(get("/api/stories/" + storyId).header(TEACHER, otherTeacherId))
                .andExpect(status().isNotFound());

        // Preparar la sesión genera un código de 7 dígitos
        String code = prepareSession(teacherId, storyId);
        assertThat(code).matches("[1-9]\\d{6}");

        // Aún no iniciada: el estudiante entra a la sala de espera, pero todavía no puede empezar
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content(accessBody(code)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(false));
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content(accessBody("zorro")))
                .andExpect(status().isBadRequest());
        Integer attemptId = join(code, "Ana Torres");
        Integer leaverId = join(code, "Luis Ramos");
        mvc.perform(post(attempts(code) + "/" + attemptId + "/heartbeat"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(false));
        mvc.perform(post(attempts(code) + "/" + attemptId + "/start"))
                .andExpect(status().isGone());
        mvc.perform(post(attempts(code) + "/" + attemptId + "/finish"))
                .andExpect(status().isConflict());

        // El docente ve en tiempo real quiénes esperan
        mvc.perform(get("/api/stories").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("WAITING"))
                .andExpect(jsonPath("$[0].accessCode").value(code))
                .andExpect(jsonPath("$[0].waitingCount").value(2))
                .andExpect(jsonPath("$[0].studentCount").value(0));
        mvc.perform(get("/api/stories/" + storyId + "/waiting-room").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.waitingCount").value(2))
                .andExpect(jsonPath("$.students[0].studentName").value("Ana Torres"))
                .andExpect(jsonPath("$.students[1].studentName").value("Luis Ramos"));
        mvc.perform(get("/api/stories/" + storyId + "/waiting-room").header(TEACHER, otherTeacherId))
                .andExpect(status().isNotFound());

        // Iniciar por 30 minutos: conserva el código que ya tenían los estudiantes
        Instant before = Instant.now();
        String started = json(mvc.perform(post("/api/stories/" + storyId + "/start").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"durationMinutes\":30}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(true))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.accessCode").value(code)));
        assertThat(Instant.parse(JsonPath.read(started, "$.closesAt")))
                .isBetween(before.plusSeconds(29 * 60), before.plusSeconds(31 * 60));

        // La sala de espera se entera de que empezó y pide las preguntas (sin respuestas correctas)
        mvc.perform(post(attempts(code) + "/" + attemptId + "/heartbeat"))
                .andExpect(jsonPath("$.open").value(true));
        mvc.perform(post(attempts(code) + "/" + attemptId + "/start"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.story.questions[0].options[0].correct").value(nullValue()))
                .andExpect(jsonPath("$.answeredQuestionIds", hasSize(0)));

        // Ana responde la primera (bien) en cuanto la contesta; un reintento no la cambia
        answer(code, attemptId, questionIds.getFirst(), rightOption, "madriguera")
                .andExpect(status().isNoContent());
        answer(code, attemptId, questionIds.getFirst(), wrongOption, null)
                .andExpect(status().isNoContent());
        // Al recargar la página retoma desde la que falta
        mvc.perform(post(attempts(code) + "/" + attemptId + "/start"))
                .andExpect(jsonPath("$.answeredQuestionIds", hasSize(1)))
                .andExpect(jsonPath("$.answeredQuestionIds[0]").value(questionIds.getFirst()));

        // El docente termina la historia antes de que Ana acabe: se toma lo que respondió
        mvc.perform(post("/api/stories/" + storyId + "/close").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(false))
                .andExpect(jsonPath("$.totalStudents").value(1)) // Luis nunca empezó: no cuenta
                .andExpect(jsonPath("$.finishedStudents").value(1))
                .andExpect(jsonPath("$.averageScore").value(10.0))
                .andExpect(jsonPath("$.students[0].studentName").value("Ana Torres"))
                .andExpect(jsonPath("$.students[0].correctCount").value(1))
                .andExpect(jsonPath("$.students[0].timeUp").value(true))
                .andExpect(jsonPath("$.mostConsultedWords[0].word").value("madriguera"));

        // Ya cerrada: no puede seguir respondiendo, pero sí ver su resultado
        answer(code, attemptId, questionIds.get(1), null, null)
                .andExpect(status().isGone());
        mvc.perform(post(attempts(code) + "/" + attemptId + "/finish"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correctCount").value(1))
                .andExpect(jsonPath("$.incorrectCount").value(0))
                .andExpect(jsonPath("$.unansweredCount").value(1))
                .andExpect(jsonPath("$.score").value(10.0))
                .andExpect(jsonPath("$.timeUp").value(true));
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content(accessBody(code)))
                .andExpect(status().isGone());
        mvc.perform(post(attempts(code)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"Tarde\"}"))
                .andExpect(status().isGone());
        mvc.perform(post(attempts(code) + "/" + leaverId + "/heartbeat"))
                .andExpect(status().isGone());

        mvc.perform(get("/api/stories").header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("CLOSED"))
                .andExpect(jsonPath("$[0].studentCount").value(1))
                .andExpect(jsonPath("$[0].waitingCount").value(0))
                .andExpect(jsonPath("$[0].coverUrl").isNotEmpty());

        // Los resultados se descargan en Excel, con las fechas en la zona del docente
        String export = "/api/stories/" + storyId + "/results/export";
        byte[] xlsx = mvc.perform(get(export).header(TEACHER, teacherId).param("timeZone", "America/Lima"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", startsWith("application/vnd.openxmlformats")))
                .andReturn().getResponse().getContentAsByteArray();
        try (Workbook book = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet sheet = book.getSheet("Resultados");
            assertThat(sheet.getRow(0).getCell(0).getStringCellValue()).isEqualTo("El zorro y la luna");
            Row ana = sheet.getRow(sheet.getLastRowNum());
            assertThat(ana.getCell(1).getStringCellValue()).isEqualTo("Ana Torres");
            assertThat(ana.getCell(2).getNumericCellValue()).isEqualTo(10.0);
            assertThat(ana.getCell(5).getStringCellValue()).isEqualTo("Se le acabó el tiempo");
            assertThat(ana.getCell(6).getStringCellValue()).isEqualTo("madriguera (2)");
        }
        mvc.perform(get(export).header(TEACHER, teacherId).param("timeZone", "Marte/Olimpo"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(export).header(TEACHER, otherTeacherId))
                .andExpect(status().isNotFound());

        // Con respuestas registradas ya no se puede editar el contenido
        mvc.perform(put("/api/stories/" + storyId).header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storyBody(coverId)))
                .andExpect(status().isConflict());

        // Otra sesión es de otra clase: no empieza mientras queden los resultados de la anterior
        mvc.perform(post("/api/stories/" + storyId + "/access-code").header(TEACHER, teacherId))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/stories/" + storyId + "/start").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"durationMinutes\":30}"))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/stories/" + storyId + "/results").header(TEACHER, otherTeacherId))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/stories/" + storyId + "/results").header(TEACHER, teacherId))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/stories/" + storyId + "/results").header(TEACHER, teacherId))
                .andExpect(jsonPath("$.totalStudents").value(0));

        // Una sesión nueva tiene otro código; el anterior deja de existir
        String closesAt = Instant.now().plus(Duration.ofDays(2)).toString();
        String reopened = json(mvc.perform(post("/api/stories/" + storyId + "/start").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"closesAt\":\"" + closesAt + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.open").value(true)));
        assertThat(JsonPath.<String>read(reopened, "$.accessCode")).isNotEqualTo(code).matches("\\d{7}");
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content(accessBody(code)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/stories/" + storyId + "/close").header(TEACHER, teacherId))
                .andExpect(status().isOk());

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
    void studentWhoFinishesGetsTheFullScore() throws Exception {
        String teacherId = registerTeacher();
        String story = json(mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                .contentType(MediaType.APPLICATION_JSON).content(storyBody(null))));
        Integer storyId = JsonPath.read(story, "$.id");
        String code = JsonPath.read(json(mvc.perform(post("/api/stories/" + storyId + "/start")
                .header(TEACHER, teacherId)
                .contentType(MediaType.APPLICATION_JSON).content("{\"durationMinutes\":60}"))), "$.accessCode");

        // Se une con la historia ya abierta y empieza de inmediato
        Integer attemptId = join(code, "Sofía");
        mvc.perform(post(attempts(code) + "/" + attemptId + "/start")).andExpect(status().isOk());
        List<Integer> questionIds = JsonPath.read(story, "$.questions[*].id");
        List<Integer> rightOptions = JsonPath.read(story, "$.questions[*].options[0].id");
        for (int i = 0; i < questionIds.size(); i++) {
            answer(code, attemptId, questionIds.get(i), rightOptions.get(i), null)
                    .andExpect(status().isNoContent());
        }
        // Un reintento de una pregunta ya respondida se ignora
        Integer otherOption = JsonPath.read(story, "$.questions[0].options[1].id");
        answer(code, attemptId, questionIds.getFirst(), otherOption, null)
                .andExpect(status().isNoContent());
        mvc.perform(post(attempts(code) + "/" + attemptId + "/finish"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correctCount").value(2))
                .andExpect(jsonPath("$.unansweredCount").value(0))
                .andExpect(jsonPath("$.score").value(20.0))
                .andExpect(jsonPath("$.timeUp").value(false));
        // Terminado: ya no responde más
        answer(code, attemptId, questionIds.getFirst(), rightOptions.getFirst(), null)
                .andExpect(status().isConflict());
    }

    @Test
    void regeneratingTheCodeSendsWaitingStudentsOut() throws Exception {
        String teacherId = registerTeacher();
        Integer storyId = JsonPath.read(json(mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                .contentType(MediaType.APPLICATION_JSON).content(storyBody(null)))), "$.id");
        String first = prepareSession(teacherId, storyId);
        join(first, "Ana");

        String second = prepareSession(teacherId, storyId);
        assertThat(second).isNotEqualTo(first);
        mvc.perform(post("/api/student/access").contentType(MediaType.APPLICATION_JSON)
                        .content(accessBody(first)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/stories/" + storyId + "/waiting-room").header(TEACHER, teacherId))
                .andExpect(jsonPath("$.waitingCount").value(0));

        // En curso no se puede cambiar el código
        mvc.perform(post("/api/stories/" + storyId + "/start").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"durationMinutes\":10}"))
                .andExpect(jsonPath("$.accessCode").value(second));
        mvc.perform(post("/api/stories/" + storyId + "/access-code").header(TEACHER, teacherId))
                .andExpect(status().isConflict());
        // Tampoco se pueden borrar sus resultados
        mvc.perform(delete("/api/stories/" + storyId + "/results").header(TEACHER, teacherId))
                .andExpect(status().isConflict());
    }

    @Test
    void availabilityMustBeBetweenFiveMinutesAndThirtyDays() throws Exception {
        String teacherId = registerTeacher();
        Integer storyId = JsonPath.read(json(mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                .contentType(MediaType.APPLICATION_JSON).content(storyBody(null)))), "$.id");
        String start = "/api/stories/" + storyId + "/start";
        List<String> invalid = List.of(
                "{}",
                "{\"durationMinutes\":2}",
                "{\"durationMinutes\":30,\"closesAt\":\"" + Instant.now().plus(Duration.ofHours(1)) + "\"}",
                "{\"closesAt\":\"" + Instant.now().minus(Duration.ofHours(1)) + "\"}",
                "{\"closesAt\":\"" + Instant.now().plus(Duration.ofDays(31)) + "\"}");
        for (String body : invalid) {
            mvc.perform(post(start).header(TEACHER, teacherId)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/stories/" + storyId).header(TEACHER, teacherId))
                .andExpect(jsonPath("$.status").value("NOT_STARTED"));
    }

    @Test
    void locationUsesThePublicUrlBehindAProxy() throws Exception {
        String teacherId = registerTeacher();

        // Sin proxy: la URL con la que llegó la petición
        mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content(storyBody(null)))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", startsWith("http://localhost/api/stories/")));

        // Detrás del proxy HTTPS del hosting: la URL pública, no la interna
        mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .header("X-Forwarded-Proto", "https")
                        .header("X-Forwarded-Host", "api.iread.test")
                        .header("X-Forwarded-Port", "443")
                        .contentType(MediaType.APPLICATION_JSON).content(storyBody(null)))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", startsWith("https://api.iread.test/api/stories/")));
    }

    @Test
    void storyValidationRejectsInconsistentContent() throws Exception {
        String teacherId = registerTeacher();
        String body = """
                {"title":"Mala","mode":"VIDEOS",
                 "questions":[{"questionText":"¿?","options":[{"text":"A","correct":true},{"text":"B","correct":true}]}]}
                """;

        mvc.perform(post("/api/stories").header(TEACHER, teacherId)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.questions").exists())
                .andExpect(jsonPath("$.errors['questions[0].singleCorrectOption']").exists());

    }

    @Test
    void imageCannotBeUsedInAVideoStory() throws Exception {
        String teacherId = registerTeacher();
        Integer imageId = JsonPath.read(json(mvc.perform(multipart("/api/media").file(image())
                .header(TEACHER, teacherId))), "$.id");
        String body = """
                {"title":"Videos","mode":"VIDEOS","questions":[%s,%s]}
                """.formatted(question(imageId), question(imageId));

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

    private static String attempts(String code) {
        return "/api/student/stories/" + code + "/attempts";
    }

    private static String accessBody(String code) {
        return "{\"accessCode\":\"" + code + "\"}";
    }

    private String prepareSession(String teacherId, Integer storyId) throws Exception {
        return JsonPath.read(json(mvc.perform(post("/api/stories/" + storyId + "/access-code")
                        .header(TEACHER, teacherId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("WAITING"))), "$.accessCode");
    }

    private Integer join(String code, String name) throws Exception {
        return JsonPath.read(json(mvc.perform(post(attempts(code))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"" + name + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.studentName").value(name))), "$.attemptId");
    }

    private ResultActions answer(String code, Integer attemptId, Integer questionId, Integer optionId,
                                 String consultedWord) throws Exception {
        String words = consultedWord == null ? "[]" : "[{\"word\":\"" + consultedWord + "\",\"count\":2}]";
        return mvc.perform(post(attempts(code) + "/" + attemptId + "/answers")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"questionId\":%d,\"optionId\":%s,\"consultedWords\":%s}"
                        .formatted(questionId, optionId, words)));
    }

    private String registerTeacher() throws Exception {
        return auth.registerAndGetBearer();
    }

    private static String storyBody(Integer coverId) {
        return """
                {"title":"El zorro y la luna","mode":"IMAGES","coverMediaId":%s,"questions":[%s,%s]}
                """.formatted(coverId, question(null), question(null));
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
