package com.project.iread_back.entity;

import com.project.iread_back.enumeration.StoryMode;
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
 * Historia creada por un docente. Mientras está abierta (iniciada y antes de closesAt)
 * los estudiantes pueden responderla con su palabra de acceso.
 */
@Entity
@Table(name = "story")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Story {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id", nullable = false)
    private Teacher teacher;

    @Column(nullable = false, length = 60)
    private String title;

    /** Única sin distinguir mayúsculas (colación por defecto de MySQL). */
    @Column(name = "access_word", nullable = false, unique = true, length = 30)
    private String accessWord;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private StoryMode mode;

    /** Portada; null = el frontend muestra la imagen por defecto. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cover_media_id")
    private MediaFile coverMedia;

    @Column(name = "duration_hours", nullable = false)
    private int durationHours;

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

    public Story(Teacher teacher, String title, String accessWord, StoryMode mode, MediaFile coverMedia,
                 int durationHours, List<Question> questions) {
        this.teacher = teacher;
        update(title, accessWord, mode, coverMedia, durationHours, questions);
    }

    /** Reemplaza el contenido completo (así guarda el editor del frontend). */
    public void update(String title, String accessWord, StoryMode mode, MediaFile coverMedia,
                       int durationHours, List<Question> questions) {
        this.title = title;
        this.accessWord = accessWord;
        this.mode = mode;
        this.coverMedia = coverMedia;
        this.durationHours = durationHours;
        this.questions.clear();
        for (int i = 0; i < questions.size(); i++) {
            Question question = questions.get(i);
            question.attachTo(this, i);
            this.questions.add(question);
        }
    }

    /** Abre la historia durante durationHours a partir de ahora. */
    public void start(Instant now) {
        this.active = true;
        this.startedAt = now;
        this.closesAt = now.plus(Duration.ofHours(durationHours));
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

    /** Creada pero nunca iniciada: los estudiantes pueden esperar a que el docente la abra. */
    public boolean isWaitingToStart() {
        return startedAt == null;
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
