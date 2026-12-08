package com.project.iread_back.service.impl;

import com.project.iread_back.controller.request.QuestionRequest;
import com.project.iread_back.controller.request.StartStoryRequest;
import com.project.iread_back.controller.request.StoryRequest;
import com.project.iread_back.controller.response.ConsultedWordResponse;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;
import com.project.iread_back.controller.response.WaitingRoomResponse;
import com.project.iread_back.entity.AnswerOption;
import com.project.iread_back.entity.ConsultedWord;
import com.project.iread_back.entity.MediaFile;
import com.project.iread_back.entity.Question;
import com.project.iread_back.entity.Story;
import com.project.iread_back.entity.StudentAttempt;
import com.project.iread_back.entity.VocabularyEntry;
import com.project.iread_back.enumeration.MediaKind;
import com.project.iread_back.enumeration.StoryMode;
import com.project.iread_back.exception.BusinessRuleException;
import com.project.iread_back.exception.InvalidRequestException;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.mapper.AttemptMapper;
import com.project.iread_back.mapper.StoryMapper;
import com.project.iread_back.repository.StoryRepository;
import com.project.iread_back.repository.StudentAttemptRepository;
import com.project.iread_back.repository.projection.StoryAttemptCounts;
import com.project.iread_back.service.AccessCodeGenerator;
import com.project.iread_back.service.MediaService;
import com.project.iread_back.service.ResultsSpreadsheet;
import com.project.iread_back.service.StoryService;
import com.project.iread_back.service.TeacherService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StoryServiceImpl implements StoryService {

    private static final int TOP_CONSULTED_WORDS = 10;

    private final StoryRepository storyRepository;
    private final StudentAttemptRepository attemptRepository;
    private final TeacherService teacherService;
    private final MediaService mediaService;
    private final AccessCodeGenerator accessCodeGenerator;
    private final StoryMapper storyMapper;
    private final AttemptMapper attemptMapper;
    private final ResultsSpreadsheet resultsSpreadsheet;
    private final Clock clock;

    @Override
    @Transactional
    public StoryResponse create(Long teacherId, StoryRequest request) {
        Story story = new Story(
                teacherService.getEntity(teacherId),
                request.title().trim(),
                request.mode(),
                cover(teacherId, request.coverMediaId()),
                questions(teacherId, request)
        );
        return storyMapper.toResponse(storyRepository.saveAndFlush(story), now());
    }

    @Override
    @Transactional(readOnly = true)
    public List<StorySummaryResponse> findAll(Long teacherId) {
        Instant now = now();
        Map<Long, StoryAttemptCounts> counts = attemptRepository
                .countByTeacher(teacherId, StudentAttempt.presentSince(now)).stream()
                .collect(Collectors.toMap(StoryAttemptCounts::storyId, Function.identity()));
        return storyRepository.findAllByTeacherIdOrderByCreatedAtDesc(teacherId).stream()
                .map(story -> storyMapper.toSummary(
                        story, counts.getOrDefault(story.getId(), StoryAttemptCounts.NONE), now))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public StoryResponse get(Long teacherId, Long storyId) {
        return storyMapper.toResponse(findOwned(teacherId, storyId), now());
    }

    @Override
    @Transactional
    public StoryResponse update(Long teacherId, Long storyId, StoryRequest request) {
        Story story = findOwned(teacherId, storyId);
        if (story.isOpen(now())) {
            throw new BusinessRuleException("Cierra la historia antes de editarla");
        }
        if (attemptRepository.hasStarted(storyId)) {
            throw new BusinessRuleException(
                    "La historia ya tiene respuestas de estudiantes; crea una nueva para cambiar su contenido");
        }
        List<Long> previousMedia = story.mediaIds();
        story.update(
                request.title().trim(),
                request.mode(),
                cover(teacherId, request.coverMediaId()),
                questions(teacherId, request)
        );
        storyRepository.saveAndFlush(story);
        // Como en el editor del frontend: los archivos reemplazados se borran solo al guardar.
        mediaService.deleteIfUnused(previousMedia);
        return storyMapper.toResponse(story, now());
    }

    @Override
    @Transactional
    public void delete(Long teacherId, Long storyId) {
        Story story = findOwned(teacherId, storyId);
        List<Long> media = story.mediaIds();
        // Los intentos y sus respuestas se eliminan en cascada en la base de datos (ON DELETE CASCADE).
        storyRepository.delete(story);
        storyRepository.flush();
        mediaService.deleteIfUnused(media);
    }

    @Override
    @Transactional
    public StoryResponse prepareSession(Long teacherId, Long storyId) {
        Story story = findOwned(teacherId, storyId);
        Instant now = now();
        if (story.isOpen(now)) {
            throw new BusinessRuleException("La historia está en curso; termínala antes de cambiar su código");
        }
        requireNoPreviousResults(story);
        attemptRepository.deleteWaiting(storyId);
        story.prepareSession(accessCodeGenerator.next());
        storyRepository.saveAndFlush(story);
        return storyMapper.toResponse(story, now);
    }

    @Override
    @Transactional
    public StoryResponse start(Long teacherId, Long storyId, StartStoryRequest request) {
        Story story = findOwned(teacherId, storyId);
        Instant now = now();
        if (story.isOpen(now)) {
            return storyMapper.toResponse(story, now);
        }
        requireNoPreviousResults(story);
        Instant closesAt = closesAt(request, now);
        if (!story.isWaitingToStart()) {
            // Cada sesión tiene su propio código: el de una sesión anterior ya no sirve.
            story.prepareSession(accessCodeGenerator.next());
        }
        story.start(now, closesAt);
        storyRepository.saveAndFlush(story);
        return storyMapper.toResponse(story, now);
    }

    @Override
    @Transactional(readOnly = true)
    public WaitingRoomResponse waitingRoom(Long teacherId, Long storyId) {
        Story story = findOwned(teacherId, storyId);
        Instant now = now();
        List<StudentAttempt> waiting = story.acceptsStudents(now)
                ? attemptRepository.findWaiting(storyId, StudentAttempt.presentSince(now))
                : List.of();
        return storyMapper.toWaitingRoom(story, waiting, now);
    }

    @Override
    @Transactional
    public StoryResultsResponse close(Long teacherId, Long storyId) {
        Story story = findOwned(teacherId, storyId);
        story.close(now());
        storyRepository.flush();
        return buildResults(story);
    }

    @Override
    @Transactional
    public StoryResultsResponse results(Long teacherId, Long storyId) {
        return buildResults(findOwned(teacherId, storyId));
    }

    @Override
    @Transactional
    public byte[] exportResults(Long teacherId, Long storyId, ZoneId zone) {
        return resultsSpreadsheet.write(buildResults(findOwned(teacherId, storyId)), zone, now());
    }

    @Override
    @Transactional
    public void clearResults(Long teacherId, Long storyId) {
        Story story = findOwned(teacherId, storyId);
        if (story.isOpen(now())) {
            throw new BusinessRuleException("La historia está en curso; termínala antes de borrar sus resultados");
        }
        attemptRepository.deleteStarted(storyId);
    }

    /**
     * Cada sesión es de una clase: sus resultados no se mezclan con los de la anterior.
     * El docente decide si los exporta y luego los borra explícitamente.
     */
    private void requireNoPreviousResults(Story story) {
        if (attemptRepository.hasStarted(story.getId())) {
            throw new BusinessRuleException("La historia tiene resultados de una sesión anterior: "
                    + "expórtalos si los necesitas y bórralos antes de iniciar otra sesión");
        }
    }

    private Story findOwned(Long teacherId, Long storyId) {
        return storyRepository.findById(storyId)
                .filter(story -> story.isOwnedBy(teacherId))
                .orElseThrow(() -> new ResourceNotFoundException("No existe la historia " + storyId));
    }

    private MediaFile cover(Long teacherId, Long coverMediaId) {
        return coverMediaId == null ? null : mediaService.getOwned(teacherId, coverMediaId, MediaKind.IMAGE);
    }

    private List<Question> questions(Long teacherId, StoryRequest request) {
        StoryMode mode = request.mode();
        return request.questions().stream().map(q -> question(teacherId, mode, q)).toList();
    }

    private Question question(Long teacherId, StoryMode mode, QuestionRequest request) {
        MediaFile media = request.mediaId() == null
                ? null
                : mediaService.getOwned(teacherId, request.mediaId(), mode.mediaKind());
        return new Question(
                request.questionText().trim(),
                media,
                request.options().stream().map(o -> new AnswerOption(o.text().trim(), o.correct())).toList(),
                request.vocabulary().stream()
                        .map(v -> new VocabularyEntry(v.word().trim(), v.meaning().trim()))
                        .toList()
        );
    }

    /** Hora de cierre pedida, dentro de los límites permitidos. */
    private static Instant closesAt(StartStoryRequest request, Instant now) {
        Instant closesAt = request.closesAt() != null
                ? request.closesAt()
                : now.plus(Duration.ofMinutes(request.durationMinutes()));
        Duration availability = Duration.between(now, closesAt);
        if (availability.compareTo(Story.MIN_AVAILABILITY) < 0
                || availability.compareTo(Story.MAX_AVAILABILITY) > 0) {
            throw new InvalidRequestException(
                    "La historia debe quedar disponible entre 5 minutos y 30 días desde ahora");
        }
        return closesAt;
    }

    /**
     * Terminada la sesión, quienes seguían respondiendo quedan con lo que alcanzaron a responder:
     * lo demás queda vacío y no suma puntos.
     */
    private void finishInProgress(Story story, Instant now) {
        if (story.isOpen(now)) {
            return;
        }
        attemptRepository.findInProgress(story.getId())
                .forEach(attempt -> attempt.finish(story.getQuestions(), true, now));
    }

    private StoryResultsResponse buildResults(Story story) {
        finishInProgress(story, now());
        // Quien se quedó en la sala de espera no participó: no cuenta en los resultados.
        List<StudentAttempt> attempts = attemptRepository.findStarted(story.getId());
        List<StudentAttempt> finished = attempts.stream().filter(StudentAttempt::isFinished).toList();

        BigDecimal average = finished.isEmpty()
                ? null
                : finished.stream().map(StudentAttempt::getScore).reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(finished.size()), 1, RoundingMode.HALF_UP);

        return new StoryResultsResponse(
                story.getId(),
                story.getTitle(),
                story.isOpen(now()),
                story.getClosesAt(),
                story.getQuestions().size(),
                StudentAttempt.MAX_SCORE,
                attempts.size(),
                finished.size(),
                average,
                attempts.stream().map(attemptMapper::toStudentResult).toList(),
                mostConsultedWords(finished)
        );
    }

    private static List<ConsultedWordResponse> mostConsultedWords(List<StudentAttempt> attempts) {
        Map<String, Integer> totals = new LinkedHashMap<>();
        for (StudentAttempt attempt : attempts) {
            for (ConsultedWord word : attempt.getConsultedWords()) {
                totals.merge(word.getWord(), word.getTimes(), Integer::sum);
            }
        }
        List<ConsultedWordResponse> words = new ArrayList<>();
        totals.forEach((word, count) -> words.add(new ConsultedWordResponse(word, count)));
        words.sort(Comparator.comparingInt(ConsultedWordResponse::count).reversed());
        return words.stream().limit(TOP_CONSULTED_WORDS).toList();
    }

    private Instant now() {
        return clock.instant();
    }
}
