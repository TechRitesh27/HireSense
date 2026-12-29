package com.p99softtraining.hiresense.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.p99softtraining.hiresense.dto.CareerDetails;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "candidate_user_profiles")
public class CandidateAccountProfile extends BaseEntity {

    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(length = 30)
    private String phone;

    @Column(name = "experience_type", length = 30)
    private String experienceType = "FRESHER";

    @Column(name = "experience_years")
    private Double experienceYears = 0.0;

    @Column(name = "current_company", length = 255)
    private String currentCompany;

    @Column(name = "current_job_role", length = 255)
    private String currentRole;

    @Column(name = "college_name", length = 255)
    private String collegeName;

    @Column(length = 255)
    private String degree;

    @Column(length = 255)
    private String branch;

    @Column(name = "graduation_year")
    private Integer graduationYear;

    @Column(name = "resume_url", length = 1000)
    private String resumeUrl;

    @Column(name = "resume_file_name", length = 255)
    private String resumeFileName;

    @JsonIgnore
    @Convert(converter = CareerDetailsConverter.class)
    @Column(name = "career_details_json", columnDefinition = "TEXT")
    private CareerDetails career;

    @Column(name = "education_json", columnDefinition = "TEXT")
    private String educationJson;

    @Column(name = "experience_json", columnDefinition = "TEXT")
    private String experienceJson;

    @Column(name = "share_track_record", nullable = false)
    private boolean shareTrackRecord = false;
}
