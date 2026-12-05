package com.p99softtraining.hiresense.dto.request;

import com.p99softtraining.hiresense.enums.CandidateStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateCandidateDecisionRequest {

    @NotNull(message = "Status is required")
    private CandidateStatus status;

    @Size(max = 1000, message = "Decision notes must not exceed 1000 characters")
    private String decisionNotes;

    private boolean sendEmail = false;
}
