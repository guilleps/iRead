package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record StoryAccessRequest(
        @NotBlank(message = "Ingresa el código de la historia")
        @Pattern(regexp = "\\d{7}", message = "El código tiene 7 dígitos")
        @Schema(example = "4829173")
        String accessCode
) {
}
