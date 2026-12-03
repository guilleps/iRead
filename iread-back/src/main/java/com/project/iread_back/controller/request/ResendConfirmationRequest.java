package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResendConfirmationRequest(
        @Schema(example = "elena@colegio.edu")
        @NotBlank(message = "Ingresa tu correo")
        @Email(message = "Ingresa un correo válido")
        @Size(max = 100, message = "El correo no debe superar los 100 caracteres")
        String email
) {
}
