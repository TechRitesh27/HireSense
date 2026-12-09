package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.enums.SessionStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Builder
public class AssignedCandidateResponse {

    private UUID candidateId;
    private String fullName;
    private String email;
    private UUID hiringDriveId;
    private String hiringDriveName;
    private String jobDescription;
    private String requiredSkills;
    private String roundName;
    private String deliveryMode;
    private LocalDateTime scheduledAt;
    private String meetingLink;
    private String venueAddress;
    private String roundInstructions;
    private UUID sessionId;         // nullable — null if no session exists yet
    private SessionStatus sessionStatus; // nullable — null if no session exists yet
}
