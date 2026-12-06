package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.response.CandidateProfileResponse;

import java.util.UUID;

public interface ResumeIntelligenceService {

    /** Triggers resume parsing and stores CandidateProfile */
    CandidateProfileResponse parseResume(UUID candidateId);

    /** Automatically parses resume in background without requiring admin session */
    void parseResumeAsync(UUID candidateId);

    /** Synchronous internal parse used by background worker */
    void parseResumeInternal(UUID candidateId);

    /** Returns the stored CandidateProfile for a candidate */
    CandidateProfileResponse getProfile(UUID candidateId);
}
