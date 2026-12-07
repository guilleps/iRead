package com.project.iread_back.controller.request;

import com.project.iread_back.enumeration.StoryMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Contenido completo de una historia, tal como lo guarda el editor.
 * El código de acceso y la disponibilidad se definen al iniciar cada sesión.
 */
public record StoryRequest(
        @NotBlank(message = "Agrega un título")
        @Size(max = 60, message = "El título no debe superar los 60 caracteres")
        String title,

        @NotNull(message = "Indica si la historia es de imágenes o de videos")
        StoryMode mode,

        /** Portada opcional (id de un archivo de tipo imagen). */
        Long coverMediaId,

        @NotNull(message = "Agrega las preguntas")
        @Size(min = 2, max = 20, message = "La historia debe tener entre 2 y 20 preguntas")
        List<@Valid @NotNull QuestionRequest> questions
) {
}
