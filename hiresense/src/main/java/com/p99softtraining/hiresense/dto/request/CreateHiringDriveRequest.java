package com.p99softtraining.hiresense.dto.request;

import com.p99softtraining.hiresense.dto.CustomFormField;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
public class CreateHiringDriveRequest {

    @NotBlank
    private String title;

    private String description;

    private String jobDescription;

    private String requiredSkills;

    private boolean publishedToBoard = false;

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

    @NotNull
    private LocalDate startDate;

    @NotNull
    private LocalDate endDate;
}
