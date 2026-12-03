package com.project.iread_back.controller.response;

import java.time.Instant;

/** Token de acceso que el frontend envía como "Authorization: Bearer &lt;accessToken&gt;". */
public record AuthResponse(String accessToken, String tokenType, Instant expiresAt, TeacherResponse teacher) {

    public static AuthResponse bearer(String accessToken, Instant expiresAt, TeacherResponse teacher) {
        return new AuthResponse(accessToken, "Bearer", expiresAt, teacher);
    }
}
