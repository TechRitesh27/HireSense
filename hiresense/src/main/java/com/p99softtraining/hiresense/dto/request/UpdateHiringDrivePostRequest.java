package com.p99softtraining.hiresense.dto.request;

import com.p99softtraining.hiresense.dto.CustomFormField;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class UpdateHiringDrivePostRequest {

    private boolean publishedToBoard;
    private String title;
    private String description;
    private String jobDescription;
    private String requiredSkills;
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
}
