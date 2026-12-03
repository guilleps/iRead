package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Ingresa tu correo")
        @Email(message = "Ingresa un correo válido")
        @Size(max = 100, message = "El correo no debe superar los 100 caracteres")
        @Schema(example = "elena@colegio.edu")
        String email,

        @NotBlank(message = "Ingresa tu contraseña")
        @Size(max = 72, message = "La contraseña no debe superar los 72 caracteres")
        @Schema(example = "secreta123")
        String password
) {

    /** Evita que la contraseña aparezca si el objeto se imprime en un log. */
    @Override
    public String toString() {
        return "LoginRequest[email=" + email + "]";
    }
}
