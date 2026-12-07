package com.project.iread_back.controller.response;

import java.math.BigDecimal;

/**
 * Resultado del estudiante. correct + incorrect + unanswered = totalQuestions;
 * las preguntas sin responder (por tiempo o porque la historia cerró) no suman puntos.
 */
public record AttemptResultResponse(
        Long attemptId,
        String studentName,
        int correctCount,
        int incorrectCount,
        int unansweredCount,
        int totalQuestions,
        BigDecimal score,
        int maxScore,
        boolean timeUp
) {
}
