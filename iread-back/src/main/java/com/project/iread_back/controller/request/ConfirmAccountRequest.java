package com.project.iread_back.controller.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConfirmAccountRequest(
        @NotBlank(message = "Falta el token de confirmación")
        @Size(max = 100, message = "El token no es válido")
        String token
) {

    @Override
    public String toString() {
        return "ConfirmAccountRequest[token=***]";
    }
}
