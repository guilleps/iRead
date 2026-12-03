package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;

import java.time.Instant;

/** Fila de "Mis historias". coverUrl null = usar la imagen por defecto. */
public record StorySummaryResponse(
        Long id,
        String title,
        String accessWord,
        StoryMode mode,
        String coverUrl,
        int durationHours,
        boolean active,
        boolean open,
        Instant closesAt,
        int questionCount,
        long studentCount,
        Instant createdAt
) {
}
