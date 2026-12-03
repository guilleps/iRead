package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record QuestionRequest(
        @NotBlank(message = "Escribe la pregunta")
        @Size(max = 500, message = "La pregunta no debe superar los 500 caracteres")
        String questionText,

        /** Imagen o clip de la escena (debe coincidir con el modo de la historia). */
        Long mediaId,

        @NotNull(message = "Agrega las respuestas")
        @Size(min = 2, max = 10, message = "Cada pregunta debe tener entre 2 y 10 respuestas")
        List<@Valid @NotNull OptionRequest> options,

        @Size(max = 10, message = "Cada pregunta admite como máximo 10 palabras de ayuda")
        List<@Valid @NotNull VocabularyRequest> vocabulary
) {

    public QuestionRequest {
        vocabulary = vocabulary == null ? List.of() : vocabulary;
    }

    /** Regla de validación, no un campo del JSON. */
    @Schema(hidden = true)
    @AssertTrue(message = "Cada pregunta debe tener exactamente una respuesta correcta")
    public boolean isSingleCorrectOption() {
        return options == null
                || options.stream().filter(o -> o != null && o.correct()).count() == 1;
    }
}
