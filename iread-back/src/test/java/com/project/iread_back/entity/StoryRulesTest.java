package com.project.iread_back.entity;

import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.enumeration.StoryMode;
import com.project.iread_back.enumeration.StoryStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StoryRulesTest {

    private static final Instant NOW = Instant.parse("2026-12-03T15:00:00Z");

    @Test
    void storyIsOpenOnlyDuringItsAvailabilityWindow() {
        Story story = story();
        assertThat(story.isOpen(NOW)).isFalse();
        assertThat(story.status(NOW)).isEqualTo(StoryStatus.NOT_STARTED);

        story.start(NOW, NOW.plus(Duration.ofHours(3)));
        assertThat(story.isActive()).isTrue();
        assertThat(story.status(NOW)).isEqualTo(StoryStatus.OPEN);
        assertThat(story.getClosesAt()).isEqualTo(NOW.plus(Duration.ofHours(3)));
        assertThat(story.isOpen(NOW.plus(Duration.ofHours(2)))).isTrue();
        assertThat(story.isOpen(NOW.plus(Duration.ofHours(3)))).isFalse();
        assertThat(story.status(NOW.plus(Duration.ofHours(3)))).isEqualTo(StoryStatus.CLOSED);
    }

    @Test
    void eachSessionGetsItsOwnCodeAndStartsFromScratch() {
        Story story = story();
        story.prepareSession("4829173");
        assertThat(story.status(NOW)).isEqualTo(StoryStatus.WAITING);
        assertThat(story.isWaitingToStart()).isTrue();

        story.start(NOW, NOW.plus(Duration.ofMinutes(30)));
        story.close(NOW.plus(Duration.ofMinutes(10)));
        assertThat(story.status(NOW.plus(Duration.ofMinutes(10)))).isEqualTo(StoryStatus.CLOSED);

        story.prepareSession("7310045");
        assertThat(story.getAccessCode()).isEqualTo("7310045");
        assertThat(story.getStartedAt()).isNull();
        assertThat(story.getClosesAt()).isNull();
        assertThat(story.status(NOW)).isEqualTo(StoryStatus.WAITING);
    }

    @Test
    void closingEarlyMovesTheClosingTimeToNow() {
        Story story = story();
        story.start(NOW, NOW.plus(Duration.ofHours(24)));
        Instant closedAt = NOW.plus(Duration.ofHours(1));

        story.close(closedAt);

        assertThat(story.isActive()).isFalse();
        assertThat(story.getClosesAt()).isEqualTo(closedAt);
        assertThat(story.isOpen(closedAt)).isFalse();
    }

    @Test
    void questionsAndOptionsKeepTheirOrder() {
        Story story = story();

        assertThat(story.getQuestions()).extracting(Question::getPosition).containsExactly(0, 1);
        assertThat(story.getQuestions().getFirst().getOptions())
                .extracting(AnswerOption::getPosition).containsExactly(0, 1);
    }

    @Test
    void scoreUsesTheTwentyPointScaleWithOneDecimal() {
        assertThat(StudentAttempt.computeScore(2, 3)).isEqualByComparingTo(new BigDecimal("13.3"));
        assertThat(StudentAttempt.computeScore(3, 3)).isEqualByComparingTo(new BigDecimal("20.0"));
        assertThat(StudentAttempt.computeScore(0, 5)).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void studentsCanJoinBeforeTheStartAndWhileOpenButNotAfterClosing() {
        Story story = story();
        assertThat(story.acceptsStudents(NOW)).isFalse(); // sin sesión preparada
        story.prepareSession("4829173");
        assertThat(story.acceptsStudents(NOW)).isTrue();

        story.start(NOW, NOW.plus(Duration.ofHours(1)));
        assertThat(story.acceptsStudents(NOW.plus(Duration.ofMinutes(30)))).isTrue();
        assertThat(story.acceptsStudents(NOW.plus(Duration.ofHours(1)))).isFalse();
    }

    @Test
    void attemptWaitsUntilStartedAndKeepsItsFirstStartTime() {
        StudentAttempt attempt = new StudentAttempt(story(), "Ana", NOW);
        assertThat(attempt.isWaiting()).isTrue();
        assertThat(attempt.getJoinedAt()).isEqualTo(NOW);

        Instant seen = NOW.plusSeconds(5);
        attempt.markSeen(seen);
        assertThat(attempt.getLastSeenAt()).isEqualTo(seen);

        Instant started = NOW.plusSeconds(10);
        attempt.start(started);
        attempt.start(NOW.plusSeconds(60)); // recargó la página
        assertThat(attempt.isWaiting()).isFalse();
        assertThat(attempt.getStartedAt()).isEqualTo(started);
    }

    @Test
    void waitingStudentIsPresentWhileHeartbeatsKeepArriving() {
        assertThat(StudentAttempt.presentSince(NOW)).isEqualTo(NOW.minus(StudentAttempt.PRESENCE_TIMEOUT));
    }

    @Test
    void finishingKeepsWhatWasAnsweredAndLeavesTheRestBlank() {
        Story story = story();
        Question first = story.getQuestions().getFirst();
        StudentAttempt attempt = new StudentAttempt(story, "Ana", NOW);
        attempt.start(NOW);

        assertThat(attempt.answer(first, first.getOptions().getFirst(),
                List.of(new ConsultedWord("bosque", 1)))).isTrue();
        // Reintento: se conserva la primera respuesta y no se duplica
        assertThat(attempt.answer(first, first.getOptions().get(1), List.of(new ConsultedWord("Bosque", 2))))
                .isFalse();

        attempt.finish(story.getQuestions(), true, NOW.plusSeconds(60));

        assertThat(attempt.getCorrectCount()).isEqualTo(1);
        assertThat(attempt.getAnsweredCount()).isEqualTo(1);
        assertThat(attempt.getTotalQuestions()).isEqualTo(2);
        assertThat(attempt.getScore()).isEqualByComparingTo(new BigDecimal("10.0"));
        assertThat(attempt.isTimeUp()).isTrue();
        assertThat(attempt.getConsultedWords()).singleElement()
                .satisfies(word -> assertThat(word.getTimes()).isEqualTo(1));

        // Finalizar de nuevo no cambia nada
        attempt.finish(story.getQuestions(), false, NOW.plusSeconds(90));
        assertThat(attempt.getFinishedAt()).isEqualTo(NOW.plusSeconds(60));
        assertThat(attempt.getTotalQuestions()).isEqualTo(2);
    }

    private static Story story() {
        Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
                new Role(RoleName.USER));
        return new Story(teacher, "El zorro", StoryMode.IMAGES, null,
                List.of(question("¿Quién?"), question("¿Dónde?")));
    }

    private static Question question(String text) {
        return new Question(text, null,
                List.of(new AnswerOption("A", true), new AnswerOption("B", false)), List.of());
    }
}
