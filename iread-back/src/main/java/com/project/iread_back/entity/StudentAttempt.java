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
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Participación de un estudiante (sin cuenta) en una historia.
 * Reemplaza a student + student_activity del backend anterior.
 *
 * <p>Ciclo de vida: se crea al ingresar su nombre (sala de espera, {@code startedAt} null),
 * empieza cuando la historia está abierta, guarda cada respuesta en cuanto la da y termina al
 * finalizar o cuando la historia cierra: lo respondido hasta ese momento es lo que cuenta.
 * Mientras espera, la sala de espera del frontend renueva {@code lastSeenAt} con cada consulta.</p>
 */
@Entity
@Table(name = "student_attempt")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StudentAttempt {

    /** Escala vigesimal: el puntaje se reparte entre las preguntas de la historia. */
    public static final int MAX_SCORE = 20;

    /**
     * Sin noticias del estudiante durante este tiempo, se considera que dejó la sala de espera
     * (el frontend consulta cada 5 s: tolera dos consultas perdidas).
     */
    public static final Duration PRESENCE_TIMEOUT = Duration.ofSeconds(15);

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

    /** Cuándo ingresó su nombre y entró a la sala de espera. */
    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt;

    /** Última señal de vida del estudiante (cada consulta de la sala de espera). */
    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    /** null = sigue en la sala de espera; con valor, ya recibió las preguntas. */
    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<StudentAnswer> answers = new ArrayList<>();

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("times DESC")
    private List<ConsultedWord> consultedWords = new ArrayList<>();

    /** El estudiante ingresa su nombre: queda en la sala de espera. */
    public StudentAttempt(Story story, String studentName, Instant now) {
        this.story = story;
        this.studentName = studentName;
        this.joinedAt = now;
        this.lastSeenAt = now;
    }

    /** Señal de vida mientras espera. */
    public void markSeen(Instant now) {
        this.lastSeenAt = now;
    }

    /** Recibe las preguntas. Idempotente: si recarga la página conserva su hora de inicio. */
    public void start(Instant now) {
        if (startedAt == null) {
            this.startedAt = now;
        }
        this.lastSeenAt = now;
    }

    public boolean isWaiting() {
        return startedAt == null;
    }

    /** Quien dio señales de vida después de este instante sigue en la sala de espera. */
    public static Instant presentSince(Instant now) {
        return now.minus(PRESENCE_TIMEOUT);
    }

    /**
     * Guarda la respuesta a una pregunta (option null = se le acabó el tiempo de la pregunta)
     * y las palabras de ayuda que consultó en ella.
     *
     * @return false si esa pregunta ya estaba respondida (se conserva la primera respuesta,
     * así un reintento por mala conexión no cambia nada)
     */
    public boolean answer(Question question, AnswerOption option, List<ConsultedWord> words) {
        if (hasAnswered(question)) {
            return false;
        }
        StudentAnswer answer = new StudentAnswer(question, option);
        answer.attachTo(this);
        answers.add(answer);
        words.forEach(this::addConsultedWord);
        return true;
    }

    /**
     * Termina la participación y calcula el puntaje en el servidor. Las preguntas que no llegó a
     * responder quedan vacías y no suman puntos. Idempotente.
     *
     * @param timeUp la historia cerró antes de que terminara
     */
    public void finish(List<Question> questions, boolean timeUp, Instant now) {
        if (isFinished()) {
            return;
        }
        questions.stream()
                .filter(question -> !hasAnswered(question))
                .forEach(question -> {
                    StudentAnswer blank = new StudentAnswer(question, null);
                    blank.attachTo(this);
                    answers.add(blank);
                });
        this.correctCount = (int) answers.stream().filter(StudentAnswer::isCorrect).count();
        this.score = computeScore(correctCount, questions.size());
        this.timeUp = timeUp;
        this.finishedAt = now;
    }

    public boolean isFinished() {
        return finishedAt != null;
    }

    public int getTotalQuestions() {
        return answers.size();
    }

    /** Preguntas en las que eligió una opción (las vacías no cuentan). */
    public int getAnsweredCount() {
        return (int) answers.stream().filter(answer -> answer.getOption() != null).count();
    }

    /** Preguntas ya contestadas o vencidas, en orden: sirve para retomar al recargar la página. */
    public List<Long> answeredQuestionIds() {
        return answers.stream().map(answer -> answer.getQuestion().getId()).toList();
    }

    private boolean hasAnswered(Question question) {
        return answers.stream()
                .map(StudentAnswer::getQuestion)
                .anyMatch(q -> q == question || (q.getId() != null && q.getId().equals(question.getId())));
    }

    private void addConsultedWord(ConsultedWord word) {
        consultedWords.stream()
                .filter(existing -> existing.getWord().equalsIgnoreCase(word.getWord()))
                .findFirst()
                .ifPresentOrElse(existing -> existing.addTimes(word.getTimes()), () -> {
                    word.attachTo(this);
                    consultedWords.add(word);
                });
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
