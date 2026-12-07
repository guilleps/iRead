package com.project.iread_back.controller.response;

import java.time.Instant;

/** Estudiante en la sala de espera de una historia. */
public record WaitingStudentResponse(Long attemptId, String studentName, Instant joinedAt) {
}
