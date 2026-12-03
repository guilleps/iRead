package com.project.iread_back.controller.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Resultados de una historia (reemplaza la respuesta de "deactivate" del backend anterior). */
public record StoryResultsResponse(
        Long storyId,
        String title,
        boolean open,
        Instant closesAt,
        int totalQuestions,
        int maxScore,
        int totalStudents,
        int finishedStudents,
        BigDecimal averageScore,
        List<StudentResultResponse> students,
        List<ConsultedWordResponse> mostConsultedWords
) {
}
