package com.p99softtraining.hiresense.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(
        name = "interviewer_assignments",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_assignment_drive_round_interviewer_cand",
                        columnNames = {"hiring_drive_id", "interview_round_id", "interviewer_id", "candidate_id"}
                )
        }
)
public class InterviewerAssignment extends BaseEntity{

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "hiring_drive_id", nullable = false)
    private HiringDrive hiringDrive;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "interviewer_id", nullable = false)
    private User interviewer;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @ManyToOne(optional = true, fetch = FetchType.LAZY)
    @JoinColumn(name = "interview_round_id")
    private InterviewRound interviewRound;
}
