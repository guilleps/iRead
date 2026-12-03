package com.project.iread_back.controller.request;

import jakarta.validation.constraints.NotNull;

/** optionId null = no respondió esa pregunta. */
public record AnswerRequest(
        @NotNull(message = "Falta la pregunta")
        Long questionId,

        Long optionId
) {
}
