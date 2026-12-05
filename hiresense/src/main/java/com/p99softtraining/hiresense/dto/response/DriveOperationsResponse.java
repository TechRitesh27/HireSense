package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.enums.SessionStatus;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.UUID;

@Getter
@Builder
public class DriveOperationsResponse {

    private UUID hiringDriveId;
    private String hiringDriveTitle;

    // Pipeline funnel counts
    private int totalCandidates;
    private int importedCount;
    private int assignedCount;
    private int inProgressCount;
    private int completedCount;
    private int selectedCount;
    private int rejectedCount;

    // Session summary
    private int totalSessions;
    private int pendingSessionsCount;
    private int inProgressSessionsCount;
    private int completedSessionsCount;

    // Actionable bottlenecks
    private List<CandidateSummary> unassignedCandidates;
    private List<PendingSessionItem> pendingSessions;
    private List<InterviewerWorkloadItem> interviewerWorkloads;

    @Getter
    @Builder
    public static class CandidateSummary {
        private UUID candidateId;
        private String fullName;
        private String email;
    }

    @Getter
    @Builder
    public static class PendingSessionItem {
        private UUID sessionId;
        private UUID candidateId;
        private String candidateName;
        private String roundName;
        private String interviewerName;
        private SessionStatus status;
    }

    @Getter
    @Builder
    public static class InterviewerWorkloadItem {
        private UUID interviewerId;
        private String interviewerName;
        private String interviewerEmail;
        private int totalSessions;
        private int pendingCount;
        private int inProgressCount;
        private int completedCount;
        private Double averageScoreGiven;
    }
}
