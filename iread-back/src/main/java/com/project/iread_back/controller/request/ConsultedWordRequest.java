package com.project.iread_back.controller.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ConsultedWordRequest(
        @NotBlank @Size(max = 100)
        String word,

        @NotNull @Min(1)
        Integer count
) {
}
