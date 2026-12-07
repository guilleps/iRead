package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;
import com.project.iread_back.enumeration.StoryStatus;

import java.time.Instant;
import java.util.List;

/** Detalle completo para el docente (incluye las respuestas correctas). */
public record StoryResponse(
        Long id,
        String title,
        /** Código de la sesión actual o de la última; null si nunca se preparó una. */
        String accessCode,
        StoryStatus status,
        StoryMode mode,
        MediaResponse cover,
        boolean active,
        boolean open,
        Instant startedAt,
        Instant closesAt,
        Instant createdAt,
        Instant updatedAt,
        List<QuestionResponse> questions
) {
}
