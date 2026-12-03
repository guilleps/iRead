package com.project.iread_back.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Participación de un estudiante (sin cuenta) en una historia.
 * Reemplaza a student + student_activity del backend anterior.
 */
@Entity
@Table(name = "student_attempt")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StudentAttempt {

    /** Escala vigesimal: el puntaje se reparte entre las preguntas de la historia. */
    public static final int MAX_SCORE = 20;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "story_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Story story;

    @Column(name = "student_name", nullable = false, length = 60)
    private String studentName;

    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(nullable = false, precision = 4, scale = 1)
    private BigDecimal score = BigDecimal.ZERO;

    @Column(name = "time_up", nullable = false)
    private boolean timeUp;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<StudentAnswer> answers = new ArrayList<>();

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("times DESC")
    private List<ConsultedWord> consultedWords = new ArrayList<>();

    public StudentAttempt(Story story, String studentName, Instant startedAt) {
        this.story = story;
        this.studentName = studentName;
        this.startedAt = startedAt;
    }

    /** Registra las respuestas y calcula el puntaje en el servidor. */
    public void finish(List<StudentAnswer> answers, List<ConsultedWord> consultedWords, boolean timeUp,
                       Instant now) {
        answers.forEach(answer -> {
            answer.attachTo(this);
            this.answers.add(answer);
        });
        consultedWords.forEach(word -> {
            word.attachTo(this);
            this.consultedWords.add(word);
        });
        this.correctCount = (int) answers.stream().filter(StudentAnswer::isCorrect).count();
        this.score = computeScore(correctCount, answers.size());
        this.timeUp = timeUp;
        this.finishedAt = now;
    }

    public boolean isFinished() {
        return finishedAt != null;
    }

    public int getTotalQuestions() {
        return answers.size();
    }

    public List<StudentAnswer> getAnswers() {
        return Collections.unmodifiableList(answers);
    }

    public List<ConsultedWord> getConsultedWords() {
        return Collections.unmodifiableList(consultedWords);
    }

    static BigDecimal computeScore(int correct, int total) {
        if (total == 0) {
            return BigDecimal.ZERO.setScale(1);
        }
        return BigDecimal.valueOf((long) correct * MAX_SCORE)
                .divide(BigDecimal.valueOf(total), 1, RoundingMode.HALF_UP);
    }
}
