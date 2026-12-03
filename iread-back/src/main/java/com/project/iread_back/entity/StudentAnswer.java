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
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** Respuesta de un estudiante a una pregunta (option null = no respondió). */
@Entity
@Table(name = "student_answer")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StudentAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private StudentAttempt attempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Question question;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "option_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private AnswerOption option;

    @Column(nullable = false)
    private boolean correct;

    public StudentAnswer(Question question, AnswerOption option) {
        this.question = question;
        this.option = option;
        this.correct = option != null && option.isCorrect();
    }

    void attachTo(StudentAttempt attempt) {
        this.attempt = attempt;
    }
}
