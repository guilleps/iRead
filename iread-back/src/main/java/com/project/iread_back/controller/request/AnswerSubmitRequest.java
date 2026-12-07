package com.project.iread_back.controller.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Respuesta a una pregunta, enviada en cuanto el estudiante la da.
 * optionId null = se le acabó el tiempo de la pregunta sin elegir.
 */
public record AnswerSubmitRequest(
        @NotNull(message = "Falta la pregunta")
        Long questionId,

        Long optionId,

        /** Palabras de ayuda que consultó en esta pregunta. */
        @Size(max = 50, message = "Demasiadas palabras consultadas")
        List<@Valid @NotNull ConsultedWordRequest> consultedWords
) {

    public AnswerSubmitRequest {
        consultedWords = consultedWords == null ? List.of() : consultedWords;
    }
}
