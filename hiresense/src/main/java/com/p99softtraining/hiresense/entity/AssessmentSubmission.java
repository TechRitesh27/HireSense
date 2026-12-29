package com.p99softtraining.hiresense.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(
        name = "assessment_submissions",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_assessment_submission_candidate",
                        columnNames = {"round_assessment_id", "candidate_id"}
                )
        }
)
public class AssessmentSubmission extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "round_assessment_id", nullable = false)
    private RoundAssessment roundAssessment;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "answers_json", columnDefinition = "TEXT")
    private String answersJson;

    @Column(name = "code_submission", columnDefinition = "TEXT")
    private String codeSubmission;

    @Column(name = "coding_snapshot", columnDefinition = "TEXT")
    private String codingSnapshot;

    @Column(name = "coding_language", length = 50)
    private String codingLanguage;

    @Column(name = "mcq_score", nullable = false)
    private Double mcqScore = 0.0;

    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt = LocalDateTime.now();
}
