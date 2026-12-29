package com.p99softtraining.hiresense.dto.request;

import com.p99softtraining.hiresense.dto.CareerDetails;
import jakarta.validation.Valid;
import com.p99softtraining.hiresense.dto.EducationEntry;
import com.p99softtraining.hiresense.dto.ExperienceEntry;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
public class CreateCandidateRequest {

    @NotBlank(message = "Full name is required")
    @Pattern(regexp = "^[a-zA-Z\\s.'-]{2,100}$", message = "Enter a valid full name (letters and spaces only)")
    private String fullName;

    @Email(message = "Enter a valid email address")
    @NotBlank(message = "Email is required")
    private String email;

    @NotBlank(message = "Phone number is required")
    @Pattern(regexp = "^[+]?[0-9\\s\\-()]{7,15}$", message = "Enter a valid phone number (7-15 digits)")
    private String phone;

    @Valid
    private CareerDetails career;
    private boolean shareIdentity;

    private String experienceType = "FRESHER"; // FRESHER | EXPERIENCED

    @Min(value = 0, message = "Experience years cannot be negative")
    @Max(value = 60, message = "Experience years must be realistic")
    private Double experienceYears = 0.0;

    private String currentCompany;

    private String currentRole;

    private String collegeName;

    private String degree;

    private String branch;

    @Min(value = 1970, message = "Graduation year must be >= 1970")
    @Max(value = 2035, message = "Graduation year must be <= 2035")
    private Integer graduationYear;

    @NotBlank(message = "Resume file or URL is required")
    private String resumeUrl;

    // Set by PublicApplyPage after email + 6-digit OTP verification
    private String verificationToken;

    private Map<String, String> customResponses;

    private List<EducationEntry> educations;

    private List<ExperienceEntry> experiences;
}
