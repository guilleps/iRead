package com.project.iread_back.service.impl;

import com.project.iread_back.controller.request.AnswerSubmitRequest;
import com.project.iread_back.controller.request.AttemptJoinRequest;
import com.project.iread_back.controller.request.ConsultedWordRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.AttemptStatusResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;
import com.project.iread_back.entity.AnswerOption;
import com.project.iread_back.entity.ConsultedWord;
import com.project.iread_back.entity.Question;
import com.project.iread_back.entity.Story;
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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class StudentServiceImpl implements StudentService {

    private final StoryRepository storyRepository;
    private final StudentAttemptRepository attemptRepository;
    private final StoryMapper storyMapper;
    private final AttemptMapper attemptMapper;
    private final Clock clock;

    /** Tope de estudiantes conectados a la vez en una historia (evita llenarla de participantes falsos). */
    @Value("${app.students.max-per-story:100}")
    private int maxStudentsPerStory;

    @Override
    @Transactional(readOnly = true)
    public StoryAccessResponse access(String accessCode) {
        // Aún no iniciada: open = false para que el estudiante espere; ya cerrada: 410.
        Story story = findJoinable(accessCode);
        return storyMapper.toAccess(story, story.isOpen(clock.instant()));
    }

    @Override
    @Transactional
    public AttemptStatusResponse join(String accessCode, AttemptJoinRequest request) {
        Story story = findJoinable(accessCode);
        Instant now = clock.instant();
        if (attemptRepository.countActive(story.getId(), StudentAttempt.presentSince(now)) >= maxStudentsPerStory) {
            throw new BusinessRuleException("La historia ya tiene el máximo de " + maxStudentsPerStory
                    + " estudiantes conectados. Pídele ayuda a tu docente.");
        }
        StudentAttempt attempt = attemptRepository.save(
                new StudentAttempt(story, request.studentName().trim(), now));
        return attemptMapper.toStatus(attempt, story, now);
    }

    @Override
    @Transactional
    public AttemptStatusResponse heartbeat(String accessCode, Long attemptId) {
        Story story = findJoinable(accessCode);
        StudentAttempt attempt = findAttempt(story, attemptId);
        Instant now = clock.instant();
        attempt.markSeen(now);
        return attemptMapper.toStatus(attempt, story, now);
    }

    @Override
    @Transactional
    public AttemptStartResponse start(String accessCode, Long attemptId) {
        Story story = findOpen(accessCode);
        StudentAttempt attempt = findAttempt(story, attemptId);
        if (attempt.isFinished()) {
            throw new BusinessRuleException("Ya enviaste tus respuestas");
        }
        attempt.start(clock.instant());
        return new AttemptStartResponse(attempt.getId(), attempt.getStudentName(),
                storyMapper.toStudentView(story), attempt.answeredQuestionIds());
    }

    @Override
    @Transactional
    public void answer(String accessCode, Long attemptId, AnswerSubmitRequest request) {
        // Cerrada (por tiempo o por el docente): ya no se aceptan más respuestas.
        Story story = findOpen(accessCode);
        StudentAttempt attempt = findAttempt(story, attemptId);
        if (attempt.isWaiting()) {
            throw new BusinessRuleException("Aún no has empezado la historia");
        }
        if (attempt.isFinished()) {
            throw new BusinessRuleException("Ya enviaste tus respuestas");
        }
        Question question = story.findQuestion(request.questionId()).orElseThrow(() ->
                new InvalidRequestException("La pregunta " + request.questionId() + " no es de esta historia"));
        attempt.answer(question, option(question, request.optionId()), consultedWords(request.consultedWords()));
    }

    @Override
    @Transactional
    public AttemptResultResponse finish(String accessCode, Long attemptId) {
        Story story = findByAccessCode(accessCode);
        StudentAttempt attempt = findAttempt(story, attemptId);
        if (attempt.isWaiting()) {
            throw new BusinessRuleException("Aún no has empezado la historia");
        }
        Instant now = clock.instant();
        attempt.finish(story.getQuestions(), !story.isOpen(now), now);
        return attemptMapper.toResult(attemptRepository.saveAndFlush(attempt));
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

    /** Se puede entrar a la sala de espera mientras no se inicia o mientras está abierta. */
    private Story findJoinable(String accessCode) {
        Story story = findByAccessCode(accessCode);
        if (!story.acceptsStudents(clock.instant())) {
            throw new StoryClosedException();
        }
        return story;
    }

    private StudentAttempt findAttempt(Story story, Long attemptId) {
        return attemptRepository.findByIdAndStoryId(attemptId, story.getId())
                .orElseThrow(() -> new ResourceNotFoundException("No existe la participación " + attemptId));
    }

    private Story findOpen(String accessCode) {
        Story story = findByAccessCode(accessCode);
        if (!story.isOpen(clock.instant())) {
            throw new StoryClosedException();
        }
        return story;
    }

    /** Acepta el código con espacios o guiones ("482 9173"). */
    private Story findByAccessCode(String accessCode) {
        return storyRepository.findByAccessCode(accessCode.replaceAll("\\D", ""))
                .orElseThrow(() -> new ResourceNotFoundException("El código no corresponde a ninguna historia"));
    }
}
