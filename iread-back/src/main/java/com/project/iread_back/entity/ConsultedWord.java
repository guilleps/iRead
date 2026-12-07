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

/** Palabra de ayuda que el estudiante consultó y cuántas veces. */
@Entity
@Table(name = "consulted_word")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ConsultedWord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private StudentAttempt attempt;

    @Column(nullable = false, length = 100)
    private String word;

    @Column(nullable = false)
    private int times;

    public ConsultedWord(String word, int times) {
        this.word = word;
        this.times = times;
    }

    void addTimes(int more) {
        this.times += more;
    }

    void attachTo(StudentAttempt attempt) {
        this.attempt = attempt;
    }
}
