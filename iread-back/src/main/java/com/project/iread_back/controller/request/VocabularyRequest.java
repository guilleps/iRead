package com.project.iread_back.controller.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VocabularyRequest(
        @NotBlank(message = "Escribe la palabra")
        @Size(max = 100, message = "La palabra no debe superar los 100 caracteres")
        String word,

        @NotBlank(message = "Escribe el significado")
        @Size(max = 500, message = "El significado no debe superar los 500 caracteres")
        String meaning
) {
}
