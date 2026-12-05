package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.enums.CandidateStatus;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.UUID;

@Getter
@Builder
public class OverallRankedCandidateResponse {

    private int rank;
    private UUID candidateId;
    private String fullName;
    private String email;
    private CandidateStatus status;
    private String decisionNotes;
    private double overallScore;
    private int roundsCompleted;
    private List<RoundScoreItem> roundScores;
    private List<SkillEvidenceItem> skillEvidence;

    @Getter
    @Builder
    public static class RoundScoreItem {
        private UUID roundId;
        private String roundName;
        private double score;
    }

    @Getter
    @Builder
    public static class SkillEvidenceItem {
        private String skill;
        private int goodCount;
        private int averageCount;
        private int poorCount;
        private int totalEvaluated;
    }
}
