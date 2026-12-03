package com.project.iread_back.support;

import com.jayway.jsonpath.JsonPath;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Registra y confirma docentes de prueba, y devuelve su cabecera Authorization. */
@TestComponent
public class AuthClient {

    public static final String PASSWORD = "secreta123";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private RecordingEmailService mail;

    public static String uniqueEmail() {
        return "docente-" + UUID.randomUUID() + "@colegio.edu";
    }

    public static String header() {
        return HttpHeaders.AUTHORIZATION;
    }

    /** Docente nuevo, ya confirmado. Devuelve "Bearer ...". */
    public String registerAndGetBearer() throws Exception {
        String email = uniqueEmail();
        register(email);
        return confirm(mail.awaitConfirmationToken(email));
    }

    /** Solo el registro (la cuenta queda sin confirmar). */
    public void register(String email) throws Exception {
        String body = """
                {"name":"Elena","surname":"Pérez","email":"%s","password":"%s","acceptTerms":true}
                """.formatted(email, PASSWORD);
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    /** Registro y confirmación de un correo concreto. */
    public String registerConfirmed(String email) throws Exception {
        register(email);
        return confirm(mail.awaitConfirmationToken(email));
    }

    public String confirm(String token) throws Exception {
        String json = mvc.perform(post("/api/auth/confirm").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(json, "$.accessToken");
    }
}
