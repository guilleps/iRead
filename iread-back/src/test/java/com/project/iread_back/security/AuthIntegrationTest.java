package com.project.iread_back.security;

import com.jayway.jsonpath.JsonPath;
import com.project.iread_back.support.AuthClient;
import com.project.iread_back.support.IntegrationTest;
import com.project.iread_back.support.RecordingEmailService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@IntegrationTest
class AuthIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AuthClient auth;

    @Autowired
    private RecordingEmailService mail;

    @Test
    void registerSendsConfirmationAndDoesNotLogIn() throws Exception {
        String email = AuthClient.uniqueEmail();
        String body = """
                {"name":"Elena","surname":"Pérez","email":"%s","password":"secreta123",
                 "acceptTerms":true,"newsletter":true}
                """.formatted(email.toUpperCase());

        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.accessToken").doesNotExist());

        // Sin confirmar no puede entrar
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email, AuthClient.PASSWORD)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(
                        "Confirma tu correo para iniciar sesión. Si no te llegó, solicita un nuevo enlace."));

        // El enlace del correo confirma la cuenta y deja la sesión iniciada
        String token = mail.awaitConfirmationToken(email);
        mvc.perform(post("/api/auth/confirm").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.teacher.enabled").value(true))
                .andExpect(jsonPath("$.teacher.passwordHash").doesNotExist());

        // El enlace es de un solo uso
        mvc.perform(post("/api/auth/confirm").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El enlace no es válido o ya fue usado."));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email, AuthClient.PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    void unconfirmedAccountWithWrongPasswordDoesNotRevealItExists() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.register(email);

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email, "incorrecta1")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Correo o contraseña incorrectos."));
    }

    @Test
    void resendInvalidatesThePreviousLinkAndRespectsTheCooldown() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.register(email);
        String first = mail.awaitConfirmationToken(email);

        // Recién enviado: el reenvío responde igual pero no manda otro correo (espera mínima de 1 minuto)
        mvc.perform(post("/api/auth/resend-confirmation").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isAccepted());
        Thread.sleep(300);
        assertThat(mail.hasConfirmationFor(email)).isFalse();

        // Correo inexistente: misma respuesta
        mvc.perform(post("/api/auth/resend-confirmation").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + AuthClient.uniqueEmail() + "\"}"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.message").exists());

        assertThat(auth.confirm(first)).startsWith("Bearer ");
    }

    @Test
    void registerValidatesPasswordStrengthAndTerms() throws Exception {
        String body = """
                {"name":"Elena","surname":"Pérez","email":"%s","password":"solotexto","acceptTerms":false}
                """.formatted(AuthClient.uniqueEmail());

        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.password")
                        .value("La contraseña debe incluir al menos una letra y un número"))
                .andExpect(jsonPath("$.errors.acceptTerms").exists());
    }

    @Test
    void duplicatedEmailIsRejected() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.register(email);
        String body = """
                {"name":"Otra","surname":"Persona","email":"%s","password":"otra12345","acceptTerms":true}
                """.formatted(email);

        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void loginWorksWithAnyEmailCaseAndTokenOpensProtectedEndpoints() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.registerConfirmed(email);

        String json = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email.toUpperCase(), AuthClient.PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teacher.email").value(email))
                .andReturn().getResponse().getContentAsString();
        String bearer = "Bearer " + JsonPath.read(json, "$.accessToken");

        mvc.perform(get("/api/teachers/me").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        mvc.perform(put("/api/teachers/me").header(HttpHeaders.AUTHORIZATION, bearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Elena\",\"surname\":\"Pérez\",\"independent\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.independent").value(true));
    }

    @Test
    void wrongPasswordAndUnknownEmailGetTheSameAnswer() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.registerConfirmed(email);

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email, "incorrecta1")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Correo o contraseña incorrectos."));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(AuthClient.uniqueEmail(), "incorrecta1")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Correo o contraseña incorrectos."));
    }

    @Test
    void repeatedFailuresLockTheAccountTemporarily() throws Exception {
        String email = AuthClient.uniqueEmail();
        auth.registerConfirmed(email);
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                    .content(login(email, "incorrecta1"))).andExpect(status().isUnauthorized());
        }

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(login(email, AuthClient.PASSWORD)))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
    }

    @Test
    void protectedEndpointsRequireAValidToken() throws Exception {
        mvc.perform(get("/api/stories"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Debes iniciar sesión."));

        mvc.perform(get("/api/stories").header(HttpHeaders.AUTHORIZATION, "Bearer token-falso"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("El token de acceso no es válido."));
    }

    @Test
    void publicEndpointsIgnoreAnInvalidToken() throws Exception {
        mvc.perform(post("/api/student/access").header(HttpHeaders.AUTHORIZATION, "Bearer token-falso")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"accessWord\":\"no-existe\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void corsPreflightFromTheFrontendIsAllowed() throws Exception {
        mvc.perform(options("/api/stories")
                        .header(HttpHeaders.ORIGIN, "http://localhost:4200")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200"));
    }

    private static String login(String email, String password) {
        return "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
    }
}
