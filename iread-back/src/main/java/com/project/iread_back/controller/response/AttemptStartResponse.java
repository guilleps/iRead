package com.project.iread_back.controller.response;

import java.util.List;

/**
 * Preguntas para responder. answeredQuestionIds: las que ya respondió (al recargar la página
 * retoma desde la primera que falta).
 */
public record AttemptStartResponse(
        Long attemptId,
        String studentName,
        StudentStoryResponse story,
        List<Long> answeredQuestionIds
) {
}
