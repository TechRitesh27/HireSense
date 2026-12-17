package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.dto.CustomFormField;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Builder
public class HiringDriveResponse {

    private UUID id;

    private UUID companyId;

    private String companyName;

    private String title;

    private String description;

    private String jobDescription;

    private String requiredSkills;

    private String publicSlug;

    private boolean publishedToBoard;

    private String postTitle;

    private String postSummary;

    private String location;

    private String employmentType;

    private String experienceRange;

    private String salaryRange;

    private String keyResponsibilities;

    private String qualifications;

    private String otherDetails;

    private List<CustomFormField> customFields;

    private HiringDriveStatus status;

    private LocalDate startDate;

    private LocalDate endDate;

    private boolean acceptingApplications;
}
