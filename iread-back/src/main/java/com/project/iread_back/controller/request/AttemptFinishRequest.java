package com.project.iread_back.controller.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Respuestas del estudiante; las preguntas que no aparezcan cuentan como no respondidas. */
public record AttemptFinishRequest(
        @NotNull(message = "Envía las respuestas")
        @Size(max = 20, message = "Se enviaron más respuestas que preguntas")
        List<@Valid @NotNull AnswerRequest> answers,

        @Size(max = 200, message = "Demasiadas palabras consultadas")
        List<@Valid @NotNull ConsultedWordRequest> consultedWords,

        /** true si la historia cerró antes de que terminara. */
        Boolean timeUp
) {

    public AttemptFinishRequest {
        consultedWords = consultedWords == null ? List.of() : consultedWords;
        timeUp = Boolean.TRUE.equals(timeUp);
    }
}
