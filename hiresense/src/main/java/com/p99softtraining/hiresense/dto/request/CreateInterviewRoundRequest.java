package com.p99softtraining.hiresense.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.p99softtraining.hiresense.enums.DeliveryMode;
import com.p99softtraining.hiresense.enums.RoundType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
public class CreateInterviewRoundRequest {

    @NotBlank(message = "Round name must not be blank")
    private String name;

    @NotNull(message = "Round type must not be null")
    private RoundType roundType;

    private Integer roundOrder = 1;

    private Double cutoffScore = 0.0;

    private DeliveryMode deliveryMode = DeliveryMode.ONLINE;

    private Boolean requiresInterviewer;

    private Boolean requiresQuestionScreen;

    private Boolean requiresCodingScreen;

    @JsonProperty("isGroupRound")
    private Boolean isGroupRound;

    @JsonProperty("isElimination")
    private Boolean isElimination;

    private String meetingLink;

    private String venueAddress;

    private LocalDateTime scheduledAt;

    private String instructions;

    private Boolean aiConducted;

    private Integer aiQuestionCount;

    private String aiDifficulty;

    private String aiTopics;

    private String aiQuestionStyle;

    private Boolean aiUseResumeSkills;
}
