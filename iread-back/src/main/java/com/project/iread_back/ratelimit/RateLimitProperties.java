package com.project.iread_back.ratelimit;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;

/**
 * Límites de uso por IP de los endpoints públicos ({@code app.rate-limit.*}).
 * Si un valor es inválido el servidor no arranca (mejor que descubrirlo con tráfico real).
 *
 * @param enabled        false = sin límites (los tests de integración generales lo apagan)
 * @param clientIpHeader cabecera con la IP real que pone el hosting (p. ej. CF-Connecting-IP);
 *                       vacía = la IP de la conexión (o X-Forwarded-For si hay proxy)
 * @param cleanupInterval cada cuánto se olvidan las IPs que ya no tienen intentos pendientes
 */
@Validated
@ConfigurationProperties(prefix = "app.rate-limit")
public record RateLimitProperties(
        @DefaultValue("true") boolean enabled,
        @DefaultValue("") String clientIpHeader,
        @DefaultValue("PT10M") @NotNull Duration cleanupInterval,
        @Valid @NotNull Limit studentAccess,
        @Valid @NotNull Limit studentJoin,
        @Valid @NotNull Limit login,
        @Valid @NotNull Limit register,
        @Valid @NotNull Limit resendConfirmation) {

    /** Hasta {@code capacity} peticiones; se recuperan de a poco hasta completarse en {@code period}. */
    public record Limit(@Positive int capacity, @NotNull Duration period) {
    }
}
