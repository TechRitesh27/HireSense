package com.p99softtraining.hiresense.dto.request;

import com.p99softtraining.hiresense.dto.CareerDetails;
import jakarta.validation.Valid;
import com.p99softtraining.hiresense.dto.EducationEntry;
import com.p99softtraining.hiresense.dto.ExperienceEntry;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class CandidateProfileUpdateRequest {

    @Pattern(regexp = "^[a-zA-Z\\s.'-]{2,100}$", message = "Enter a valid full name")
    private String fullName;

    @Pattern(regexp = "^$|^[+]?[0-9\\s\\-()]{7,15}$", message = "Enter a valid phone number (7-15 digits)")
    private String phone;

    @Valid
    private CareerDetails career;

    private String experienceType = "FRESHER";

    @Min(0)
    @Max(50)
    private Double experienceYears = 0.0;

    private String currentCompany;

    private String currentRole;

    private String collegeName;

    private String degree;

    private String branch;

    @Min(1970)
    @Max(2035)
    private Integer graduationYear;

    private String resumeUrl;

    private String resumeFileName;

    private Boolean shareTrackRecord;

    private List<EducationEntry> educations;

    private List<ExperienceEntry> experiences;
}
