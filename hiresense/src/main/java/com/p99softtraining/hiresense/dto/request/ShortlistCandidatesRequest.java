package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.constraints.NotEmpty;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class ShortlistCandidatesRequest {

    @NotEmpty(message = "At least one candidate must be selected")
    private List<UUID> candidateIds;

    private UUID nextRoundId;

    private boolean sendEmail = false;

    private Boolean rejectRemaining;
}
