package com.project.iread_back.ratelimit;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.security.autoconfigure.web.servlet.SecurityFilterProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.util.List;

import static com.project.iread_back.ratelimit.RateLimitRule.Counts.ALL;
import static com.project.iread_back.ratelimit.RateLimitRule.Counts.FAILURES;

/**
 * Límites por IP de los endpoints públicos. Pensados para un aula: muchos estudiantes suelen
 * compartir la misma IP del colegio, por eso el acceso con código solo cuenta los intentos fallidos
 * y las señales de vida, respuestas, etc. no tienen límite.
 */
@Configuration
@EnableConfigurationProperties(RateLimitProperties.class)
@ConditionalOnProperty(prefix = "app.rate-limit", name = "enabled", havingValue = "true", matchIfMissing = true)
public class RateLimitConfig {

    static final String STUDENT_JOIN_PATH = "/api/student/stories/{accessCode}/attempts";

    @Bean
    public RateLimiter rateLimiter() {
        return new RateLimiter();
    }

    @Bean
    public List<RateLimitRule> rateLimitRules(RateLimitProperties properties) {
        String wrongCode = "Demasiados códigos incorrectos.";
        return List.of(
                // Adivinar códigos: por /access o directamente al entrar con un nombre.
                RateLimitRule.of("student-access", HttpMethod.POST, "/api/student/access", FAILURES,
                        properties.studentAccess(), wrongCode),
                RateLimitRule.of("student-access", HttpMethod.POST, STUDENT_JOIN_PATH, FAILURES,
                        properties.studentAccess(), wrongCode),
                // Llenar la sala de espera de estudiantes falsos.
                RateLimitRule.of("student-join", HttpMethod.POST, STUDENT_JOIN_PATH, ALL,
                        properties.studentJoin(), "Demasiados ingresos desde esta conexión."),
                // Probar contraseñas en muchas cuentas (el bloqueo por correo ya cubre una sola cuenta).
                RateLimitRule.of("login", HttpMethod.POST, "/api/auth/login", FAILURES,
                        properties.login(), "Demasiados intentos de inicio de sesión."),
                // Cuentas falsas y correos de confirmación en masa.
                RateLimitRule.of("register", HttpMethod.POST, "/api/auth/register", ALL,
                        properties.register(), "Demasiados registros desde esta conexión."),
                RateLimitRule.of("resend-confirmation", HttpMethod.POST, "/api/auth/resend-confirmation", ALL,
                        properties.resendConfirmation(), "Demasiadas solicitudes de correo."));
    }

    /** Justo después de la cadena de Spring Security (que agrega las cabeceras CORS). */
    @Bean
    public FilterRegistrationBean<RateLimitFilter> rateLimitFilter(
            List<RateLimitRule> rateLimitRules, RateLimiter rateLimiter, RateLimitProperties properties,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver resolver) {
        FilterRegistrationBean<RateLimitFilter> registration = new FilterRegistrationBean<>(
                new RateLimitFilter(rateLimitRules, rateLimiter, properties.clientIpHeader(), resolver));
        registration.setOrder(SecurityFilterProperties.DEFAULT_FILTER_ORDER + 1);
        registration.addUrlPatterns("/api/*");
        return registration;
    }

    @Bean
    public RateLimitCleanup rateLimitCleanup(RateLimiter rateLimiter) {
        return new RateLimitCleanup(rateLimiter);
    }

    /** Libera la memoria de las IPs que ya no tienen intentos pendientes. */
    public record RateLimitCleanup(RateLimiter rateLimiter) {

        @Scheduled(fixedDelayString = "${app.rate-limit.cleanup-interval:PT10M}",
                initialDelayString = "${app.rate-limit.cleanup-interval:PT10M}")
        public void evictIdle() {
            rateLimiter.evictIdle();
        }
    }
}
