package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.dto.CustomFormField;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.UUID;

@Getter
@Builder
public class PublicDriveResponse {

    private UUID hiringDriveId;
    private String title;
    private String companyName;
    private com.p99softtraining.hiresense.service.BadgeService.Badge companyBadge;
    private String description;
    private String jobDescription;
    private String requiredSkills;
    private String publicSlug;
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
    private boolean alreadyApplied;
}
