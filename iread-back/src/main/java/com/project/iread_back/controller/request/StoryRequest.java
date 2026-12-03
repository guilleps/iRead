package com.project.iread_back.controller.request;

import com.project.iread_back.enumeration.StoryMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Contenido completo de una historia, tal como lo guarda el editor. */
public record StoryRequest(
        @NotBlank(message = "Agrega un título")
        @Size(max = 60, message = "El título no debe superar los 60 caracteres")
        String title,

        @NotBlank(message = "Agrega una palabra de acceso")
        @Size(min = 5, max = 30, message = "La palabra de acceso debe tener entre 5 y 30 caracteres")
        String accessWord,

        @NotNull(message = "Indica si la historia es de imágenes o de videos")
        StoryMode mode,

        /** Portada opcional (id de un archivo de tipo imagen). */
        Long coverMediaId,

        @NotNull(message = "Indica cuántas horas estará disponible")
        @Min(value = 1, message = "La historia debe estar disponible al menos 1 hora")
        @Max(value = 48, message = "La historia puede estar disponible como máximo 48 horas")
        Integer durationHours,

        @NotNull(message = "Agrega las preguntas")
        @Size(min = 2, max = 20, message = "La historia debe tener entre 2 y 20 preguntas")
        List<@Valid @NotNull QuestionRequest> questions
) {
}
