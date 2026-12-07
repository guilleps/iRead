package com.project.iread_back.support;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Contexto completo contra la base de Docker, con un secreto JWT propio de los tests,
 * los correos capturados en memoria (no se envían) y sin límites de uso por IP.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {
        "app.jwt.secret=" + IntegrationTest.JWT_SECRET,
        // Todos los tests llegan desde la misma IP: los límites se prueban en RateLimitIntegrationTest.
        "app.rate-limit.enabled=false"})
@AutoConfigureMockMvc
@Import({TestMailConfig.class, AuthClient.class})
public @interface IntegrationTest {

    String JWT_SECRET = "secreto-de-pruebas-de-al-menos-32-bytes-para-hmac";
}
