package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class BulkRoundScoreRequest {

    @NotEmpty(message = "Scores list must not be empty")
    @Valid
    private List<CandidateScoreEntry> scores;

    @Getter
    @Setter
    public static class CandidateScoreEntry {
        @NotNull
        private UUID candidateId;

        @NotNull
        @Min(0)
        @Max(100)
        private Double score;
    }
}
