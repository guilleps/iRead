package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.StoryMode;

import java.time.Instant;
import java.util.List;

/** Historia tal como la ve el estudiante: sin respuestas correctas. */
public record StudentStoryResponse(
        String title,
        StoryMode mode,
        String coverUrl,
        Instant closesAt,
        List<QuestionResponse> questions
) {
}
