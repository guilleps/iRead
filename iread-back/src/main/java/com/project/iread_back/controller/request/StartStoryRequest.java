package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;

import java.time.Instant;

/**
 * Hasta cuándo queda abierta la sesión: una duración en minutos (las horas se envían como minutos)
 * o una fecha y hora de cierre. Se indica solo una de las dos.
 */
public record StartStoryRequest(
        @Schema(description = "Minutos que estará abierta desde ahora", example = "30")
        @Min(value = 1, message = "La duración debe ser de al menos 1 minuto")
        Integer durationMinutes,

        @Schema(description = "Fecha y hora de cierre (ISO-8601)", example = "2026-12-20T15:30:00Z")
        Instant closesAt
) {

    @Schema(hidden = true)
    @AssertTrue(message = "Indica la duración en minutos o la fecha de cierre (solo una de las dos)")
    public boolean isAvailability() {
        return (durationMinutes == null) != (closesAt == null);
    }
}
