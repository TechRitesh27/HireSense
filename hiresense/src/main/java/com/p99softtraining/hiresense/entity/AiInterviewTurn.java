package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.Verdict;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(name = "ai_interview_turns")
public class AiInterviewTurn extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "ai_session_id", nullable = false)
    private AiInterviewSession aiSession;

    @Column(name = "turn_order", nullable = false)
    private Integer turnOrder;

    @Column(length = 120)
    private String skill;

    @Column(name = "question_text", nullable = false, columnDefinition = "TEXT")
    private String questionText;

    @Column(name = "candidate_answer", columnDefinition = "TEXT")
    private String candidateAnswer;

    @Column(name = "ai_reply", columnDefinition = "TEXT")
    private String aiReply;

    @Column(name = "understanding_summary", columnDefinition = "TEXT")
    private String understandingSummary;

    @Column(name = "score_out_of_10")
    private Integer scoreOutOf10;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Verdict verdict;

    @Column(name = "is_followup", nullable = false)
    private boolean followup = false;

    @Column(name = "answered_at")
    private LocalDateTime answeredAt;
}
