package com.project.iread_back.controller.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TeacherRegisterRequest(
        @NotBlank(message = "Ingresa tus nombres")
        @Size(max = 50, message = "Los nombres no deben superar los 50 caracteres")
        @Schema(example = "Elena")
        String name,

        @NotBlank(message = "Ingresa tus apellidos")
        @Size(max = 50, message = "Los apellidos no deben superar los 50 caracteres")
        @Schema(example = "Pérez")
        String surname,

        @NotBlank(message = "Ingresa tu correo")
        @Email(message = "Ingresa un correo válido")
        @Size(max = 100, message = "El correo no debe superar los 100 caracteres")
        @Schema(example = "elena@colegio.edu")
        String email,

        // BCrypt solo considera los primeros 72 bytes.
        @NotBlank(message = "Ingresa una contraseña")
        @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres")
        @Pattern(regexp = "^(?=.*\\p{L})(?=.*\\d).*$",
                message = "La contraseña debe incluir al menos una letra y un número")
        @Schema(example = "secreta123")
        String password,

        @AssertTrue(message = "Debes aceptar los Términos y Condiciones")
        @Schema(example = "true")
        Boolean acceptTerms,

        @Schema(example = "false")
        Boolean newsletter
) {

    /** Las casillas omitidas en el JSON cuentan como no marcadas. */
    public TeacherRegisterRequest {
        acceptTerms = Boolean.TRUE.equals(acceptTerms);
        newsletter = Boolean.TRUE.equals(newsletter);
    }

    /** Evita que la contraseña aparezca si el objeto se imprime en un log. */
    @Override
    public String toString() {
        return "TeacherRegisterRequest[email=" + email + "]";
    }
}
