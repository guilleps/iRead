package com.project.iread_back.controller.response;

public record AttemptStartResponse(Long attemptId, String studentName, StudentStoryResponse story) {
}
