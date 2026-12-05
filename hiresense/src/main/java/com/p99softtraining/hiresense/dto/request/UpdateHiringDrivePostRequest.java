package com.p99softtraining.hiresense.dto.request;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateHiringDrivePostRequest {

    private boolean publishedToBoard;
    private String postTitle;
    private String postSummary;
    private String location;
    private String employmentType;
}
