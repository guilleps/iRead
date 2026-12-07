package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;
import com.project.iread_back.enumeration.StoryStatus;

import java.time.Instant;

/**
 * Fila de "Mis historias". coverUrl null = usar la imagen por defecto.
 * studentCount: estudiantes que empezaron a responder · waitingCount: en la sala de espera ahora.
 */
public record StorySummaryResponse(
        Long id,
        String title,
        /** Código de la sesión actual o de la última; null si nunca se preparó una. */
        String accessCode,
        StoryStatus status,
        StoryMode mode,
        String coverUrl,
        boolean active,
        boolean open,
        Instant closesAt,
        int questionCount,
        long studentCount,
        long waitingCount,
        Instant createdAt
) {
}
