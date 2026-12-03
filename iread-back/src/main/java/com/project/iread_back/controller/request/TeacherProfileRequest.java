package com.project.iread_back.controller.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TeacherProfileRequest(
        @NotBlank(message = "Ingresa tus nombres")
        @Size(max = 50, message = "Los nombres no deben superar los 50 caracteres")
        String name,

        @NotBlank(message = "Ingresa tus apellidos")
        @Size(max = 50, message = "Los apellidos no deben superar los 50 caracteres")
        String surname,

        @Size(max = 120, message = "La institución no debe superar los 120 caracteres")
        String institution,

        Boolean independent,

        /** Imagen subida con POST /api/media; null = sin foto. La anterior se borra si ya no se usa. */
        Long photoMediaId,

        Boolean newsletter
) {

    /** Las casillas omitidas en el JSON cuentan como no marcadas. */
    public TeacherProfileRequest {
        independent = Boolean.TRUE.equals(independent);
        newsletter = Boolean.TRUE.equals(newsletter);
    }
}
