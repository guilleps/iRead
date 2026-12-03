package com.project.iread_back.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Correos de la aplicación (app.mail.*). La conexión SMTP se configura con spring.mail.*.
 *
 * @param from                 remitente, p. ej. "iRead &lt;no-reply@dominio&gt;"
 * @param confirmationUrl      página del frontend que recibe ?token=...
 * @param confirmationValidity vigencia del enlace de confirmación
 * @param resendCooldown       tiempo mínimo entre dos reenvíos al mismo docente
 * @param retry                reintentos ante fallos temporales del SMTP
 */
@ConfigurationProperties(prefix = "app.mail")
public record AppMailProperties(String from, String confirmationUrl, Duration confirmationValidity,
                                Duration resendCooldown, Retry retry) {

    public AppMailProperties {
        confirmationValidity = confirmationValidity == null ? Duration.ofHours(24) : confirmationValidity;
        resendCooldown = resendCooldown == null ? Duration.ofMinutes(1) : resendCooldown;
        retry = retry == null ? new Retry(3, Duration.ofSeconds(2), 2.0) : retry;
    }

    /**
     * @param maxRetries reintentos después del primer intento
     * @param delay      espera antes del primer reintento
     * @param multiplier factor de crecimiento de la espera (2s, 4s, 8s...)
     */
    public record Retry(long maxRetries, Duration delay, double multiplier) {
    }
}
