package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AttemptStartRequest(
        @NotBlank(message = "Ingresa tu nombre")
        @Size(min = 2, max = 60, message = "El nombre debe tener entre 2 y 60 caracteres")
        @Schema(example = "Ana Torres")
        String studentName
) {
}
