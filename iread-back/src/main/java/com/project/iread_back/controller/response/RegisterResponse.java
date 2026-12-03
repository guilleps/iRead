package com.project.iread_back.controller.response;

/** La cuenta queda pendiente de confirmar: aún no hay token de acceso. */
public record RegisterResponse(String message, String email) {
}
