package com.project.iread_back.service.impl;

import com.project.iread_back.controller.request.AnswerRequest;
import com.project.iread_back.controller.request.AttemptFinishRequest;
import com.project.iread_back.controller.request.AttemptStartRequest;
import com.project.iread_back.controller.request.ConsultedWordRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;
import com.project.iread_back.entity.AnswerOption;
import com.project.iread_back.entity.ConsultedWord;
import com.project.iread_back.entity.Question;
import com.project.iread_back.entity.Story;
import com.project.iread_back.entity.StudentAnswer;
import com.project.iread_back.entity.StudentAttempt;
import com.project.iread_back.exception.BusinessRuleException;
import com.project.iread_back.exception.InvalidRequestException;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.exception.StoryClosedException;
import com.project.iread_back.mapper.AttemptMapper;
import com.project.iread_back.mapper.StoryMapper;
import com.project.iread_back.repository.StoryRepository;
import com.project.iread_back.repository.StudentAttemptRepository;
import com.project.iread_back.service.StudentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class StudentServiceImpl implements StudentService {

    /** Margen para recibir las respuestas de quien terminó justo cuando cerró la historia. */
    static final Duration SUBMISSION_GRACE = Duration.ofMinutes(2);

    private final StoryRepository storyRepository;
    private final StudentAttemptRepository attemptRepository;
    private final StoryMapper storyMapper;
    private final AttemptMapper attemptMapper;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public StoryAccessResponse access(String accessWord) {
        Story story = findByAccessWord(accessWord);
        boolean open = story.isOpen(clock.instant());
        // Aún no iniciada: se informa para que el estudiante espere; ya cerrada: 410.
        if (!open && !story.isWaitingToStart()) {
            throw new StoryClosedException();
        }
        return storyMapper.toAccess(story, open);
    }

    @Override
    @Transactional
    public AttemptStartResponse startAttempt(String accessWord, AttemptStartRequest request) {
        Story story = findOpen(accessWord);
        StudentAttempt attempt = attemptRepository.save(
                new StudentAttempt(story, request.studentName().trim(), clock.instant()));
        return new AttemptStartResponse(attempt.getId(), attempt.getStudentName(), storyMapper.toStudentView(story));
    }

    @Override
    @Transactional
    public AttemptResultResponse finishAttempt(String accessWord, Long attemptId, AttemptFinishRequest request) {
        Story story = findByAccessWord(accessWord);
        StudentAttempt attempt = attemptRepository.findByIdAndStoryId(attemptId, story.getId())
                .orElseThrow(() -> new ResourceNotFoundException("No existe la participación " + attemptId));
        if (attempt.isFinished()) {
            throw new BusinessRuleException("Ya enviaste tus respuestas");
        }
        Instant now = clock.instant();
        if (story.getClosesAt() == null || now.isAfter(story.getClosesAt().plus(SUBMISSION_GRACE))) {
            throw new StoryClosedException();
        }

        attempt.finish(answers(story, request.answers()), consultedWords(request.consultedWords()),
                request.timeUp(), now);
        return attemptMapper.toResult(attemptRepository.saveAndFlush(attempt));
    }

    /** Una respuesta por cada pregunta de la historia; las omitidas quedan sin opción. */
    private static List<StudentAnswer> answers(Story story, List<AnswerRequest> requests) {
        Map<Long, Long> chosen = new HashMap<>();
        for (AnswerRequest answer : requests) {
            if (story.findQuestion(answer.questionId()).isEmpty()) {
                throw new InvalidRequestException("La pregunta " + answer.questionId() + " no es de esta historia");
            }
            if (chosen.containsKey(answer.questionId())) {
                throw new InvalidRequestException("La pregunta " + answer.questionId() + " se respondió dos veces");
            }
            chosen.put(answer.questionId(), answer.optionId());
        }
        return story.getQuestions().stream()
                .map(question -> new StudentAnswer(question, option(question, chosen.get(question.getId()))))
                .toList();
    }

    private static AnswerOption option(Question question, Long optionId) {
        if (optionId == null) {
            return null;
        }
        return question.findOption(optionId).orElseThrow(() -> new InvalidRequestException(
                "La respuesta " + optionId + " no corresponde a la pregunta " + question.getId()));
    }

    /** Agrupa la misma palabra si llega repetida. */
    private static List<ConsultedWord> consultedWords(List<ConsultedWordRequest> requests) {
        Map<String, Integer> totals = new LinkedHashMap<>();
        requests.forEach(w -> totals.merge(w.word().trim(), w.count(), Integer::sum));
        return totals.entrySet().stream()
                .map(entry -> new ConsultedWord(entry.getKey(), entry.getValue()))
                .toList();
    }

    private Story findOpen(String accessWord) {
        Story story = findByAccessWord(accessWord);
        if (!story.isOpen(clock.instant())) {
            throw new StoryClosedException();
        }
        return story;
    }

    private Story findByAccessWord(String accessWord) {
        return storyRepository.findByAccessWord(accessWord.trim())
                .orElseThrow(() -> new ResourceNotFoundException("El código no corresponde a ninguna historia"));
    }
}
