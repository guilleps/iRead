package com.project.iread_back.mapper;

import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.ConsultedWordResponse;
import com.project.iread_back.controller.response.StudentResultResponse;
import com.project.iread_back.entity.StudentAttempt;
import org.springframework.stereotype.Component;

@Component
public class AttemptMapper {

    public AttemptResultResponse toResult(StudentAttempt attempt) {
        return new AttemptResultResponse(
                attempt.getId(),
                attempt.getStudentName(),
                attempt.getCorrectCount(),
                attempt.getTotalQuestions() - attempt.getCorrectCount(),
                attempt.getTotalQuestions(),
                attempt.getScore(),
                StudentAttempt.MAX_SCORE,
                attempt.isTimeUp()
        );
    }

    public StudentResultResponse toStudentResult(StudentAttempt attempt) {
        return new StudentResultResponse(
                attempt.getId(),
                attempt.getStudentName(),
                attempt.isFinished(),
                attempt.getCorrectCount(),
                attempt.getTotalQuestions(),
                attempt.getScore(),
                attempt.isTimeUp(),
                attempt.getStartedAt(),
                attempt.getFinishedAt(),
                attempt.getConsultedWords().stream()
                        .map(w -> new ConsultedWordResponse(w.getWord(), w.getTimes()))
                        .toList()
        );
    }
}
