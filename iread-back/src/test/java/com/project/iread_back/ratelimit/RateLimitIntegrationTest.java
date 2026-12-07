package com.project.iread_back.ratelimit;

import com.jayway.jsonpath.JsonPath;
import com.project.iread_back.support.AuthClient;
import com.project.iread_back.support.IntegrationTest;
import com.project.iread_back.support.TestMailConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.concurrent.atomic.AtomicInteger;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Límites de uso con valores chicos. Cada test usa su propia IP (X-Forwarded-For, como detrás del
 * proxy del hosting) para no compartir contadores.
 *
 * Contexto propio (los demás tests apagan los límites) con ddl-auto=update: no borra el esquema
 * que usa el contexto de {@link IntegrationTest} si ya está levantado.
 */
@SpringBootTest(properties = {
        "app.jwt.secret=" + IntegrationTest.JWT_SECRET,
        "spring.jpa.hibernate.ddl-auto=update",
        "app.rate-limit.enabled=true",
        "app.rate-limit.student-access.capacity=5",
        "app.rate-limit.student-join.capacity=50",
        "app.rate-limit.login.capacity=3",
        "app.rate-limit.register.capacity=3",
        "app.rate-limit.resend-confirmation.capacity=2",
        "app.students.max-per-story=3"})
@AutoConfigureMockMvc
@Import({TestMailConfig.class, AuthClient.class})
class RateLimitIntegrationTest {

    private static final AtomicInteger NEXT_IP = new AtomicInteger(1);
    private static final String UNKNOWN_CODE = "1000000";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AuthClient auth;

    @Test
    void guessingAccessCodesGetsBlockedWithRetryAfter() throws Exception {
        String ip = newIp();
        for (int i = 0; i < 5; i++) {
            access(ip, UNKNOWN_CODE).andExpect(status().isNotFound());
        }

        access(ip, UNKNOWN_CODE)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
                .andExpect(jsonPath("$.title").value("Demasiados intentos"))
                .andExpect(jsonPath("$.detail", containsString("Demasiados códigos incorrectos. Espera")));

        // Bloqueada esa IP, tampoco sirve probar códigos al entrar con un nombre...
        mvc.perform(from(ip, post("/api/student/stories/" + UNKNOWN_CODE + "/attempts"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"studentName\":\"Bot\"}"))
                .andExpect(status().isTooManyRequests());

        // El 429 lleva CORS: el frontend (en otro dominio) puede leer el mensaje y Retry-After
        mvc.perform(from(ip, post("/api/student/access")).header(HttpHeaders.ORIGIN, "http://localhost:4200")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"accessCode\":\"" + UNKNOWN_CODE + "\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, containsString("Retry-After")));

        // ...y otra IP (otra aula) no se ve afectada.
        access(newIp(), UNKNOWN_CODE).andExpect(status().isNotFound());
    }

    @Test
    void aWholeClassroomBehindTheSameIpIsNeverBlocked() throws Exception {
        String code = storyInWaitingRoom();
        String schoolIp = newIp();

        // 30 estudiantes con la misma IP del colegio, algunos se equivocan una vez
        for (int i = 0; i < 30; i++) {
            if (i % 10 == 0) {
                access(schoolIp, UNKNOWN_CODE).andExpect(status().isNotFound());
            }
            access(schoolIp, code).andExpect(status().isOk());
        }
    }

    @Test
    void joinCodeGuessesCountAsFailures() throws Exception {
        String ip = newIp();
        for (int i = 0; i < 5; i++) {
            mvc.perform(from(ip, post("/api/student/stories/" + UNKNOWN_CODE + "/attempts"))
                            .contentType(MediaType.APPLICATION_JSON).content("{\"studentName\":\"Bot\"}"))
                    .andExpect(status().isNotFound());
        }
        access(ip, UNKNOWN_CODE).andExpect(status().isTooManyRequests());
    }

    @Test
    void aStoryAcceptsUpToTheMaximumOfConnectedStudents() throws Exception {
        String code = storyInWaitingRoom();
        String ip = newIp();
        for (int i = 1; i <= 3; i++) {
            join(ip, code, "Estudiante " + i).andExpect(status().isCreated());
        }
        join(ip, code, "Estudiante 4")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", containsString("máximo de 3 estudiantes")));
    }

    @Test
    void failedLoginsArePerIpAcrossAccounts() throws Exception {
        String ip = newIp();
        // Una contraseña común probada en cuentas distintas (el bloqueo por correo no lo frena)
        for (int i = 0; i < 3; i++) {
            login(ip, AuthClient.uniqueEmail()).andExpect(status().isUnauthorized());
        }
        login(ip, AuthClient.uniqueEmail())
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail", containsString("Demasiados intentos de inicio de sesión")));
    }

    @Test
    void registrationsArePerIp() throws Exception {
        String ip = newIp();
        for (int i = 0; i < 3; i++) {
            register(ip).andExpect(status().isCreated());
        }
        register(ip).andExpect(status().isTooManyRequests());
        register(newIp()).andExpect(status().isCreated());
    }

    @Test
    void resendConfirmationIsPerIp() throws Exception {
        String ip = newIp();
        for (int i = 0; i < 2; i++) {
            resend(ip).andExpect(status().is2xxSuccessful());
        }
        resend(ip).andExpect(status().isTooManyRequests());
    }

    @Test
    void heartbeatsAndOtherEndpointsHaveNoLimit() throws Exception {
        String ip = newIp();
        // Bloquear el acceso con código no afecta a quien ya está en la sala de espera
        for (int i = 0; i < 6; i++) {
            access(ip, UNKNOWN_CODE);
        }
        for (int i = 0; i < 20; i++) {
            mvc.perform(from(ip, post("/api/student/stories/" + UNKNOWN_CODE + "/attempts/1/heartbeat")))
                    .andExpect(status().isNotFound());
        }
    }

    // --- Ayudas ------------------------------------------------------------------

    private static String newIp() {
        return "203.0.113." + NEXT_IP.getAndIncrement();
    }

    private static MockHttpServletRequestBuilder from(String ip, MockHttpServletRequestBuilder request) {
        return request.header("X-Forwarded-For", ip);
    }

    private ResultActions access(String ip, String code) throws Exception {
        return mvc.perform(from(ip, post("/api/student/access"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"accessCode\":\"" + code + "\"}"));
    }

    private ResultActions join(String ip, String code, String name) throws Exception {
        return mvc.perform(from(ip, post("/api/student/stories/" + code + "/attempts"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"studentName\":\"" + name + "\"}"));
    }

    private ResultActions login(String ip, String email) throws Exception {
        return mvc.perform(from(ip, post("/api/auth/login")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"incorrecta1\"}"));
    }

    private ResultActions register(String ip) throws Exception {
        return mvc.perform(from(ip, post("/api/auth/register")).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Elena","surname":"Pérez","email":"%s","password":"secreta123","acceptTerms":true}
                        """.formatted(AuthClient.uniqueEmail())));
    }

    private ResultActions resend(String ip) throws Exception {
        return mvc.perform(from(ip, post("/api/auth/resend-confirmation")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + AuthClient.uniqueEmail() + "\"}"));
    }

    /** Historia con su sesión preparada; devuelve el código. */
    private String storyInWaitingRoom() throws Exception {
        String teacher = auth.registerAndGetBearer();
        String question = """
                {"questionText":"¿Dónde vive el zorro?","options":[{"text":"En el bosque","correct":true},{"text":"En el mar"}]}
                """;
        String story = mvc.perform(post("/api/stories").header(HttpHeaders.AUTHORIZATION, teacher)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Límites\",\"mode\":\"IMAGES\",\"questions\":[%s,%s]}"
                                .formatted(question, question)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Integer storyId = JsonPath.read(story, "$.id");
        String prepared = mvc.perform(post("/api/stories/" + storyId + "/access-code")
                        .header(HttpHeaders.AUTHORIZATION, teacher))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(prepared, "$.accessCode");
    }
}
