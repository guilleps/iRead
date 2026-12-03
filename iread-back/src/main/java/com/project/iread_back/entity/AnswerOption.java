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

@Entity
@Table(name = "answer_option")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AnswerOption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false, length = 255)
    private String text;

    @Column(nullable = false)
    private boolean correct;

    public AnswerOption(String text, boolean correct) {
        this.text = text;
        this.correct = correct;
    }

    void attachTo(Question question, int position) {
        this.question = question;
        this.position = position;
    }
}
