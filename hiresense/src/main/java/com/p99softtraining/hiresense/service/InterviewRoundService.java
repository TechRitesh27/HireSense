package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.BulkRoundScoreRequest;
import com.p99softtraining.hiresense.dto.request.CreateInterviewRoundRequest;
import com.p99softtraining.hiresense.dto.request.ShortlistCandidatesRequest;
import com.p99softtraining.hiresense.dto.response.InterviewRoundResponse;

import java.util.List;
import java.util.UUID;

public interface InterviewRoundService {

    InterviewRoundResponse createRound(UUID hiringDriveId, CreateInterviewRoundRequest request);

    List<InterviewRoundResponse> getRoundsForHiringDrive(UUID hiringDriveId);

    int shortlistCandidates(UUID hiringDriveId, UUID roundId, ShortlistCandidatesRequest request);

    int recordBulkRoundScores(UUID hiringDriveId, UUID roundId, BulkRoundScoreRequest request);

    int inviteCandidatesToRound(UUID hiringDriveId, UUID roundId);
}
