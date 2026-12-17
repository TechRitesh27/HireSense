package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@Entity
@Table(name = "hiring_drives")
public class HiringDrive extends BaseEntity {

    @ManyToOne(optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "job_description", columnDefinition = "TEXT")
    private String jobDescription;

    @Column(name = "required_skills", columnDefinition = "TEXT")
    private String requiredSkills;

    @Column(name = "public_slug", unique = true, length = 120)
    private String publicSlug;

    @Column(name = "published_to_board", nullable = false)
    private boolean publishedToBoard = false;

    @Column(name = "post_title", length = 255)
    private String postTitle;

    @Column(name = "post_summary", columnDefinition = "TEXT")
    private String postSummary;

    @Column(name = "location", length = 150)
    private String location;

    @Column(name = "employment_type", length = 80)
    private String employmentType;

    @Column(name = "experience_range", length = 120)
    private String experienceRange;

    @Column(name = "salary_range", length = 120)
    private String salaryRange;

    @Column(name = "key_responsibilities", columnDefinition = "TEXT")
    private String keyResponsibilities;

    @Column(name = "qualifications", columnDefinition = "TEXT")
    private String qualifications;

    @Column(name = "other_details", columnDefinition = "TEXT")
    private String otherDetails;

    @Column(name = "custom_fields_json", columnDefinition = "TEXT")
    private String customFieldsJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private HiringDriveStatus status;

    @Column(nullable = false)
    private LocalDate startDate;

    @Column(nullable = false)
    private LocalDate endDate;

    @Column(name = "accepting_applications", nullable = false)
    private boolean acceptingApplications = true;
}
