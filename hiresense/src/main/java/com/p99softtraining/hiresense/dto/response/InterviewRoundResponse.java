package com.p99softtraining.hiresense.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.p99softtraining.hiresense.enums.DeliveryMode;
import com.p99softtraining.hiresense.enums.RoundType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Builder
public class InterviewRoundResponse {

    private UUID id;
    private UUID hiringDriveId;
    private String name;
    private RoundType roundType;
    private Integer roundOrder;
    private Double cutoffScore;
    private DeliveryMode deliveryMode;
    private boolean requiresInterviewer;
    private boolean requiresQuestionScreen;
    private boolean requiresCodingScreen;
    @JsonProperty("isGroupRound")
    private boolean isGroupRound;
    @JsonProperty("isElimination")
    private boolean isElimination;
    private String meetingLink;
    private String venueAddress;
    private LocalDateTime scheduledAt;
    private String instructions;
    private boolean aiConducted;
    private Integer aiQuestionCount;
    private String aiDifficulty;
    private String aiTopics;
    private String aiQuestionStyle;
    private boolean aiUseResumeSkills;
}
