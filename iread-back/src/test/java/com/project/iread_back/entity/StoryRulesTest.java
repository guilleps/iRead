package com.project.iread_back.entity;

import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.enumeration.StoryMode;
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
        Story story = story(3);
        assertThat(story.isOpen(NOW)).isFalse();

        story.start(NOW);
        assertThat(story.isActive()).isTrue();
        assertThat(story.getClosesAt()).isEqualTo(NOW.plus(Duration.ofHours(3)));
        assertThat(story.isOpen(NOW.plus(Duration.ofHours(2)))).isTrue();
        assertThat(story.isOpen(NOW.plus(Duration.ofHours(3)))).isFalse();
    }

    @Test
    void closingEarlyMovesTheClosingTimeToNow() {
        Story story = story(24);
        story.start(NOW);
        Instant closedAt = NOW.plus(Duration.ofHours(1));

        story.close(closedAt);

        assertThat(story.isActive()).isFalse();
        assertThat(story.getClosesAt()).isEqualTo(closedAt);
        assertThat(story.isOpen(closedAt)).isFalse();
    }

    @Test
    void questionsAndOptionsKeepTheirOrder() {
        Story story = story(1);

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

    private static Story story(int hours) {
        Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
                new Role(RoleName.USER));
        return new Story(teacher, "El zorro", "zorro-123", StoryMode.IMAGES, null, hours,
                List.of(question("¿Quién?"), question("¿Dónde?")));
    }

    private static Question question(String text) {
        return new Question(text, null,
                List.of(new AnswerOption("A", true), new AnswerOption("B", false)), List.of());
    }
}
