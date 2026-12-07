package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.UpdateCandidateDecisionRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.ExcelUploadResponse;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface CandidateService {

    CandidateResponse createCandidate(UUID hiringDriveId, CreateCandidateRequest request);

    CandidateResponse updateCandidate(UUID hiringDriveId, UUID candidateId, CreateCandidateRequest request);

    void deleteCandidate(UUID hiringDriveId, UUID candidateId);

    Map<String, Integer> recalculateAtsScores(UUID hiringDriveId, UUID candidateId);

    List<CandidateResponse> getCandidatesForHiringDrive(UUID hiringDriveId);

    ExcelUploadResponse uploadCandidatesFromExcel(UUID hiringDriveId, MultipartFile file);

    ExcelUploadResponse importCandidatesFromUrl(UUID hiringDriveId, String url);

    CandidateResponse updateCandidateDecision(UUID hiringDriveId, UUID candidateId, UpdateCandidateDecisionRequest request);

    CandidateResponse reopenCandidate(UUID hiringDriveId, UUID candidateId, CandidateStatus targetStatus, String notes);

    Map<String, Object> getCandidateHistory(UUID hiringDriveId, UUID candidateId);

    Map<String, Integer> bulkAtsFilter(UUID hiringDriveId, Integer minAtsScore, Integer topN, UUID targetRoundId, boolean rejectBelow, boolean sendEmail);
}
