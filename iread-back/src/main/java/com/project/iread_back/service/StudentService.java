package com.project.iread_back.service;

import com.project.iread_back.controller.request.AttemptFinishRequest;
import com.project.iread_back.controller.request.AttemptStartRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;

/** Participación de los estudiantes (sin cuenta, identificados por la palabra de acceso). */
public interface StudentService {

    StoryAccessResponse access(String accessWord);

    AttemptStartResponse startAttempt(String accessWord, AttemptStartRequest request);

    AttemptResultResponse finishAttempt(String accessWord, Long attemptId, AttemptFinishRequest request);
}
