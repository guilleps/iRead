package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;

import java.time.Instant;

/** open = false: el docente aún no la inicia (el estudiante espera y vuelve a consultar). */
public record StoryAccessResponse(
        String title,
        StoryMode mode,
        String coverUrl,
        int questionCount,
        boolean open,
        Instant closesAt
) {
}
