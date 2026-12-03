package com.project.iread_back.controller.response;

import java.time.Instant;

public record TeacherResponse(
        Long id,
        String name,
        String surname,
        String fullName,
        String email,
        String institution,
        boolean independent,
        String photoUrl,
        Long photoMediaId,
        boolean newsletter,
        String role,
        boolean enabled,
        Instant termsAcceptedAt,
        Instant createdAt
) {
}
