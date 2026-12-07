package com.project.iread_back.controller.response;

import java.time.Instant;

/**
 * Estado de la participación mientras el estudiante está en la sala de espera.
 * open = true: el docente ya inició la historia y puede pedir sus preguntas.
 */
public record AttemptStatusResponse(
        Long attemptId,
        String studentName,
        boolean open,
        Instant closesAt
) {
}
