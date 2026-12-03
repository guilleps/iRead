package com.project.iread_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Palabra de ayuda que el estudiante puede consultar en una pregunta. */
@Entity
@Table(name = "vocabulary_entry")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class VocabularyEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(nullable = false, length = 100)
    private String word;

    @Column(nullable = false, length = 500)
    private String meaning;

    public VocabularyEntry(String word, String meaning) {
        this.word = word;
        this.meaning = meaning;
    }

    void attachTo(Question question) {
        this.question = question;
    }
}
