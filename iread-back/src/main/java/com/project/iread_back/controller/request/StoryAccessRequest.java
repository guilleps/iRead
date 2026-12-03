package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

public record StoryAccessRequest(
        @NotBlank(message = "Ingresa el código de la historia")
        @Schema(example = "zorro-luna")
        String accessWord
) {
}
