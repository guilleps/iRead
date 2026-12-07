package com.project.iread_back.entity;

import com.project.iread_back.enumeration.StoryMode;
import com.project.iread_back.enumeration.StoryStatus;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Historia creada por un docente. Cada vez que el docente prepara una sesión recibe un código
 * de acceso nuevo; mientras está abierta (iniciada y antes de closesAt) los estudiantes la
 * responden con ese código.
 */
@Entity
@Table(name = "story")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Story {

    /** Dígitos del código de acceso. */
    public static final int ACCESS_CODE_LENGTH = 7;

    /** Lo mínimo y lo máximo que puede quedar abierta una sesión. */
    public static final Duration MIN_AVAILABILITY = Duration.ofMinutes(5);
    public static final Duration MAX_AVAILABILITY = Duration.ofDays(30);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id", nullable = false)
    private Teacher teacher;

    @Column(nullable = false, length = 60)
    private String title;

    /**
     * Código numérico con el que entran los estudiantes, único entre todas las historias.
     * Se genera uno nuevo en cada sesión; null = nunca se preparó una.
     */
    @Column(name = "access_code", unique = true, length = ACCESS_CODE_LENGTH)
    private String accessCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private StoryMode mode;

    /** Portada; null = el frontend muestra la imagen por defecto. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cover_media_id")
    private MediaFile coverMedia;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "closes_at")
    private Instant closesAt;

    @OneToMany(mappedBy = "story", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<Question> questions = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Story(Teacher teacher, String title, StoryMode mode, MediaFile coverMedia, List<Question> questions) {
        this.teacher = teacher;
        update(title, mode, coverMedia, questions);
    }

    /** Reemplaza el contenido completo (así guarda el editor del frontend). */
    public void update(String title, StoryMode mode, MediaFile coverMedia, List<Question> questions) {
        this.title = title;
        this.mode = mode;
        this.coverMedia = coverMedia;
        this.questions.clear();
        for (int i = 0; i < questions.size(); i++) {
            Question question = questions.get(i);
            question.attachTo(this, i);
            this.questions.add(question);
        }
    }

    /**
     * Prepara una sesión nueva con otro código: los estudiantes ya pueden entrar a la sala de espera.
     * El código anterior deja de servir.
     */
    public void prepareSession(String accessCode) {
        this.accessCode = accessCode;
        this.active = false;
        this.startedAt = null;
        this.closesAt = null;
    }

    /** Abre la sesión preparada hasta closesAt (el servicio valida el rango permitido). */
    public void start(Instant now, Instant closesAt) {
        this.active = true;
        this.startedAt = now;
        this.closesAt = closesAt;
    }

    /** El docente la cierra antes de tiempo (o al ver los resultados). */
    public void close(Instant now) {
        this.active = false;
        if (closesAt == null || closesAt.isAfter(now)) {
            this.closesAt = now;
        }
    }

    public boolean isOpen(Instant now) {
        return active && closesAt != null && now.isBefore(closesAt);
    }

    /** Sesión preparada pero sin iniciar: los estudiantes esperan a que el docente la abra. */
    public boolean isWaitingToStart() {
        return accessCode != null && startedAt == null;
    }

    public StoryStatus status(Instant now) {
        if (isOpen(now)) {
            return StoryStatus.OPEN;
        }
        if (isWaitingToStart()) {
            return StoryStatus.WAITING;
        }
        return startedAt == null ? StoryStatus.NOT_STARTED : StoryStatus.CLOSED;
    }

    /** Los estudiantes pueden entrar (a la sala de espera o a responder): aún no se inicia o está abierta. */
    public boolean acceptsStudents(Instant now) {
        return isWaitingToStart() || isOpen(now);
    }

    public boolean isOwnedBy(Long teacherId) {
        return teacher.getId().equals(teacherId);
    }

    public List<Question> getQuestions() {
        return Collections.unmodifiableList(questions);
    }

    public Optional<Question> findQuestion(Long questionId) {
        return questions.stream().filter(question -> question.getId().equals(questionId)).findFirst();
    }

    /** Ids de todos los archivos que usa (portada y escenas). */
    public List<Long> mediaIds() {
        return Stream.concat(
                        Stream.ofNullable(coverMedia),
                        questions.stream().map(Question::getMedia).filter(java.util.Objects::nonNull))
                .map(MediaFile::getId)
                .distinct()
                .toList();
    }
}
