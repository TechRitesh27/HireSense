package com.p99softtraining.hiresense.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.UUID;

@Getter
@Builder
public class PublicDriveResponse {

    private UUID hiringDriveId;
    private String title;
    private String companyName;
    private String description;
    private String jobDescription;
    private String requiredSkills;
    private String publicSlug;
    private String postTitle;
    private String postSummary;
    private String location;
    private String employmentType;
}
