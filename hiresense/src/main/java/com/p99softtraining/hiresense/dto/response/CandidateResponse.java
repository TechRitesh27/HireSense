package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.dto.EducationEntry;
import com.p99softtraining.hiresense.dto.ExperienceEntry;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Builder
public class CandidateResponse {

    private UUID id;

    private UUID hiringDriveId;

    private String hiringDriveTitle;

    private String fullName;

    private String email;

    private String phone;

    private String collegeName;

    private String degree;

    private String branch;

    private Integer graduationYear;

    private String experienceType;

    private Double experienceYears;

    private String currentCompany;

    private String currentRole;

    private Map<String, String> customResponses;

    private List<EducationEntry> educations;

    private List<ExperienceEntry> experiences;

    private String resumeUrl;

    private CandidateStatus status;

    private String decisionNotes;

    private Integer jdMatchScore;

    private String resumeProfileStatus;

    private UUID currentRoundId;

    private String currentRoundName;

    private UUID eliminatedRoundId;

    private String eliminatedRoundName;

    private Double latestRoundScore;

    private String latestRoundName;
}
