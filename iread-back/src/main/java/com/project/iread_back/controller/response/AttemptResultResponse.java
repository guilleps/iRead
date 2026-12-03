package com.project.iread_back.controller.response;

import java.math.BigDecimal;

public record AttemptResultResponse(
        Long attemptId,
        String studentName,
        int correctCount,
        int incorrectCount,
        int totalQuestions,
        BigDecimal score,
        int maxScore,
        boolean timeUp
) {
}
