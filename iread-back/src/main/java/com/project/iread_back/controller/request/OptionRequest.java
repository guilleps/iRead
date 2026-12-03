package com.project.iread_back.controller.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OptionRequest(
        @NotBlank(message = "Escribe el texto de la respuesta")
        @Size(max = 255, message = "La respuesta no debe superar los 255 caracteres")
        String text,

        Boolean correct
) {

    public OptionRequest {
        correct = Boolean.TRUE.equals(correct);
    }
}
