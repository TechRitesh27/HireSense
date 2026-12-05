package com.p99softtraining.hiresense.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "round_assessments")
public class RoundAssessment extends BaseEntity {

    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "interview_round_id", nullable = false, unique = true)
    private InterviewRound interviewRound;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes = 30;

    @Column(name = "questions_json", nullable = false, columnDefinition = "TEXT")
    private String questionsJson;
}
