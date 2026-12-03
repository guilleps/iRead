package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;

import java.time.Instant;
import java.util.List;

/** Detalle completo para el docente (incluye las respuestas correctas). */
public record StoryResponse(
        Long id,
        String title,
        String accessWord,
        StoryMode mode,
        MediaResponse cover,
        int durationHours,
        boolean active,
        boolean open,
        Instant startedAt,
        Instant closesAt,
        Instant createdAt,
        Instant updatedAt,
        List<QuestionResponse> questions
) {
}
