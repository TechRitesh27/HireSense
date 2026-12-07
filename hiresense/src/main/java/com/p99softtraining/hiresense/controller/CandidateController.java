package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.UpdateCandidateDecisionRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.ExcelUploadResponse;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.service.CandidateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring-drives/{hiringDriveId}/candidates")
@RequiredArgsConstructor
public class CandidateController {

    private final CandidateService candidateService;

    @PostMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CandidateResponse> createCandidate(
            @PathVariable UUID hiringDriveId,
            @Valid @RequestBody CreateCandidateRequest request
    ) {

        return new ResponseEntity<>(
                candidateService.createCandidate(hiringDriveId, request),
                HttpStatus.CREATED
        );
    }

    @PutMapping("/{candidateId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CandidateResponse> updateCandidate(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @Valid @RequestBody CreateCandidateRequest request
    ) {
        return ResponseEntity.ok(candidateService.updateCandidate(hiringDriveId, candidateId, request));
    }

    @DeleteMapping("/{candidateId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Void> deleteCandidate(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId
    ) {
        candidateService.deleteCandidate(hiringDriveId, candidateId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/recalculate-ats")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> recalculateAtsScores(
            @PathVariable UUID hiringDriveId,
            @RequestParam(value = "candidateId", required = false) UUID candidateId
    ) {
        return ResponseEntity.ok(candidateService.recalculateAtsScores(hiringDriveId, candidateId));
    }

    @GetMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<CandidateResponse>> getCandidates(
            @PathVariable UUID hiringDriveId
    ) {

        return ResponseEntity.ok(
                candidateService.getCandidatesForHiringDrive(hiringDriveId)
        );
    }

    @PostMapping("/upload")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<ExcelUploadResponse> uploadCandidates(
            @PathVariable UUID hiringDriveId,
            @RequestParam("file") MultipartFile file
    ) {

        return ResponseEntity.ok(
                candidateService.uploadCandidatesFromExcel(
                        hiringDriveId,
                        file
                )
        );
    }

    @PostMapping("/import-url")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<ExcelUploadResponse> importCandidatesFromUrl(
            @PathVariable UUID hiringDriveId,
            @RequestParam("url") String url
    ) {

        return ResponseEntity.ok(
                candidateService.importCandidatesFromUrl(
                        hiringDriveId,
                        url
                )
        );
    }

    @PatchMapping("/{candidateId}/decision")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CandidateResponse> updateCandidateDecision(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @Valid @RequestBody UpdateCandidateDecisionRequest request
    ) {
        return ResponseEntity.ok(
                candidateService.updateCandidateDecision(hiringDriveId, candidateId, request)
        );
    }

    @PatchMapping("/{candidateId}/reopen")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CandidateResponse> reopenCandidate(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @RequestBody(required = false) Map<String, String> payload
    ) {
        CandidateStatus targetStatus = CandidateStatus.IMPORTED;
        String notes = null;
        if (payload != null) {
            if (payload.get("targetStatus") != null && !payload.get("targetStatus").isBlank()) {
                targetStatus = CandidateStatus.valueOf(payload.get("targetStatus").trim().toUpperCase());
            }
            notes = payload.get("notes");
        }
        return ResponseEntity.ok(
                candidateService.reopenCandidate(hiringDriveId, candidateId, targetStatus, notes)
        );
    }

    @GetMapping("/{candidateId}/history")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER')")
    public ResponseEntity<Map<String, Object>> getCandidateHistory(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(candidateService.getCandidateHistory(hiringDriveId, candidateId));
    }

    @PostMapping("/ats-filter")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> bulkAtsFilter(
            @PathVariable UUID hiringDriveId,
            @RequestBody Map<String, Object> payload
    ) {
        Integer minAtsScore = payload.get("minAtsScore") != null ? ((Number) payload.get("minAtsScore")).intValue() : null;
        Integer topN = payload.get("topN") != null ? ((Number) payload.get("topN")).intValue() : null;
        UUID targetRoundId = payload.get("targetRoundId") != null && !payload.get("targetRoundId").toString().isBlank()
                ? UUID.fromString(payload.get("targetRoundId").toString()) : null;
        boolean rejectBelow = Boolean.TRUE.equals(payload.get("rejectBelow"));
        boolean sendEmail = Boolean.TRUE.equals(payload.get("sendEmail"));
        return ResponseEntity.ok(candidateService.bulkAtsFilter(hiringDriveId, minAtsScore, topN, targetRoundId, rejectBelow, sendEmail));
    }
}
