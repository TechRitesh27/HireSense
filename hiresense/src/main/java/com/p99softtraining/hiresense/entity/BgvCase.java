package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.BgvCaseStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(
        name = "bgv_cases",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_bgv_case_drive_candidate", columnNames = {"hiring_drive_id", "candidate_id"})
        }
)
public class BgvCase extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "hiring_drive_id", nullable = false)
    private HiringDrive hiringDrive;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private BgvCaseStatus status = BgvCaseStatus.AWAITING_CANDIDATE;

    @Column(name = "overall_notes", columnDefinition = "TEXT")
    private String overallNotes;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
