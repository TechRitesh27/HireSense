package com.p99softtraining.hiresense.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class AutoShortlistRequest {

    private Double minScore;

    private Integer topN;

    private UUID nextRoundId;

    private boolean sendEmail = true;

    private Boolean rejectRemaining;
}
