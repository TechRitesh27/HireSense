package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.p99softtraining.hiresense.dto.CareerDetails;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@Entity
@Table(
        name = "candidates",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_candidates_hiring_drive_email",
                        columnNames = {"hiring_drive_id", "email"}
                )
        }
)

public class Candidate extends BaseEntity {

    @ManyToOne(optional = false)
    @JoinColumn(name = "hiring_drive_id", nullable = false)
    private HiringDrive hiringDrive;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false, length = 30)
    private String phone;

    @Column(nullable = true)
    private String collegeName;

    @Column(nullable = true)
    private String degree;

    @Column(nullable = true)
    private String branch;

    @Column(nullable = true)
    private Integer graduationYear;

    @Column(name = "experience_type", length = 30)
    private String experienceType = "FRESHER";

    @Column(name = "experience_years")
    private Double experienceYears = 0.0;

    @Column(name = "current_company", length = 255)
    private String currentCompany;

    @Column(name = "current_job_role", length = 255)
    private String currentRole;

    @Column(name = "custom_responses_json", columnDefinition = "TEXT")
    private String customResponsesJson;

    @JsonIgnore
    @Convert(converter = CareerDetailsConverter.class)
    @Column(name = "career_details_json", columnDefinition = "TEXT")
    private CareerDetails career;

    @Column(name = "education_json", columnDefinition = "TEXT")
    private String educationJson;

    @Column(name = "experience_json", columnDefinition = "TEXT")
    private String experienceJson;

    @Column(nullable = false, length = 1000)
    private String resumeUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private CandidateStatus status;

    @Column(length = 1000)
    private String decisionNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "current_round_id")
    private InterviewRound currentRound;

    @Column(name = "eliminated_round_id")
    private UUID eliminatedRoundId;

    @Column(name = "eliminated_round_name", length = 255)
    private String eliminatedRoundName;
}
