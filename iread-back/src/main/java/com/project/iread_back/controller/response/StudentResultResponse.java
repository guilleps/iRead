package com.project.iread_back.controller.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record StudentResultResponse(
        Long attemptId,
        String studentName,
        boolean finished,
        int correctCount,
        int totalQuestions,
        BigDecimal score,
        boolean timeUp,
        Instant startedAt,
        Instant finishedAt,
        List<ConsultedWordResponse> consultedWords
) {
}
