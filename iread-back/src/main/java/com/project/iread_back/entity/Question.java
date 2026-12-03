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

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Entity
@Table(name = "question")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "story_id", nullable = false)
    private Story story;

    @Column(nullable = false)
    private int position;

    @Column(name = "question_text", nullable = false, length = 500)
    private String questionText;

    /** Imagen o clip que muestra esta parte de la historia. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_id")
    private MediaFile media;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<AnswerOption> options = new ArrayList<>();

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<VocabularyEntry> vocabulary = new ArrayList<>();

    public Question(String questionText, MediaFile media, List<AnswerOption> options,
                    List<VocabularyEntry> vocabulary) {
        this.questionText = questionText;
        this.media = media;
        for (int i = 0; i < options.size(); i++) {
            AnswerOption option = options.get(i);
            option.attachTo(this, i);
            this.options.add(option);
        }
        vocabulary.forEach(entry -> {
            entry.attachTo(this);
            this.vocabulary.add(entry);
        });
    }

    void attachTo(Story story, int position) {
        this.story = story;
        this.position = position;
    }

    public List<AnswerOption> getOptions() {
        return Collections.unmodifiableList(options);
    }

    public List<VocabularyEntry> getVocabulary() {
        return Collections.unmodifiableList(vocabulary);
    }

    public Optional<AnswerOption> findOption(Long optionId) {
        return options.stream().filter(option -> option.getId().equals(optionId)).findFirst();
    }
}
