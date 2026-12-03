package com.project.iread_back.controller.response;

import java.util.List;

public record QuestionResponse(
        Long id,
        int position,
        String questionText,
        MediaResponse media,
        List<OptionResponse> options,
        List<VocabularyResponse> vocabulary
) {
}
