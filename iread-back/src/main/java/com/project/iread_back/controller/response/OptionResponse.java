package com.project.iread_back.controller.response;

/** correct es null en la vista del estudiante (no se revela la respuesta). */
public record OptionResponse(Long id, String text, Boolean correct) {
}
