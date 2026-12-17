package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.DeliveryMode;
import com.p99softtraining.hiresense.enums.RoundType;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(
        name = "interview_rounds",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_interview_round_hiring_drive_name",
                        columnNames = {"hiring_drive_id", "name"}
                )
        }
)
public class InterviewRound extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "hiring_drive_id", nullable = false)
    private HiringDrive hiringDrive;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private RoundType roundType;

    @Column(name = "round_order", nullable = false)
    private Integer roundOrder = 1;

    @Column(name = "cutoff_score")
    private Double cutoffScore = 0.0;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_mode", nullable = false, length = 20)
    private DeliveryMode deliveryMode = DeliveryMode.ONLINE;

    @Column(name = "requires_interviewer", nullable = false)
    private boolean requiresInterviewer = true;

    @Column(name = "requires_question_screen", nullable = false)
    private boolean requiresQuestionScreen = false;

    @Column(name = "requires_coding_screen", nullable = false)
    private boolean requiresCodingScreen = false;

    @Column(name = "is_group_round", nullable = false)
    private boolean isGroupRound = false;

    @Column(name = "is_elimination", nullable = false)
    private boolean isElimination = true;

    @Column(name = "meeting_link", length = 500)
    private String meetingLink;

    @Column(name = "venue_address", length = 500)
    private String venueAddress;

    @Column(name = "scheduled_at")
    private LocalDateTime scheduledAt;

    @Column(name = "instructions", columnDefinition = "TEXT")
    private String instructions;

    @Column(name = "ai_conducted", nullable = false)
    private boolean aiConducted = false;

    @Column(name = "ai_question_count")
    private Integer aiQuestionCount = 5;

    @Column(name = "ai_difficulty", length = 20)
    private String aiDifficulty = "MEDIUM";

    @Column(name = "ai_topics", columnDefinition = "TEXT")
    private String aiTopics;

    @Column(name = "ai_question_style", columnDefinition = "TEXT")
    private String aiQuestionStyle;

    @Column(name = "ai_use_resume_skills", nullable = false)
    private boolean aiUseResumeSkills = true;

    @Column(nullable = false)
    private boolean deleted = false;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;
}
