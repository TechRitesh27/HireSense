package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.enums.BgvCheckStatus;
import com.p99softtraining.hiresense.enums.BgvCheckType;
import com.p99softtraining.hiresense.service.BgvService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class BgvController {

    private final BgvService bgvService;

    @PostMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/bgv/initiate")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> initiateBgv(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @RequestParam(defaultValue = "true") boolean sendEmail,
            @RequestBody(required = false) InitiateBgvRequest req
    ) {
        return ResponseEntity.ok(bgvService.initiateBgvForDrive(
                hiringDriveId,
                candidateId,
                sendEmail,
                req != null ? req.getChecks() : null
        ));
    }

    @PostMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/bgv/checks")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> addCheck(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @RequestBody AddCheckRequest req
    ) {
        return ResponseEntity.ok(bgvService.addCheckToCase(hiringDriveId, candidateId, req.getCheckType(), req.getLabel()));
    }

    @DeleteMapping("/hiring-drives/{hiringDriveId}/bgv/checks/{checkId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> removeCheck(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID checkId
    ) {
        return ResponseEntity.ok(bgvService.removeCheckFromCase(hiringDriveId, checkId));
    }

    @GetMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/bgv")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> getAdminBgv(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId
    ) {
        Map<String, Object> bgv = bgvService.getAdminBgvCase(hiringDriveId, candidateId);
        return bgv != null ? ResponseEntity.ok(bgv) : ResponseEntity.noContent().build();
    }

    @PatchMapping("/hiring-drives/{hiringDriveId}/bgv/checks/{checkId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> reviewCheck(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID checkId,
            @RequestBody ReviewCheckRequest req
    ) {
        return ResponseEntity.ok(bgvService.reviewCheck(hiringDriveId, checkId, req.getStatus(), req.getReviewerNotes()));
    }

    @GetMapping("/candidate/bgv")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<List<Map<String, Object>>> getMyBgvCases() {
        return ResponseEntity.ok(bgvService.getMyBgvCases());
    }

    @PostMapping("/candidate/bgv/checks/{checkId}/submit")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> submitCandidateCheck(
            @PathVariable UUID checkId,
            @RequestBody SubmitCheckRequest req
    ) {
        return ResponseEntity.ok(bgvService.submitCandidateCheck(checkId, req.getEvidenceUrl(), req.getCandidateNotes()));
    }

    @Data
    public static class InitiateBgvRequest {
        private List<BgvService.BgvCheckInput> checks;
    }

    @Data
    public static class AddCheckRequest {
        private BgvCheckType checkType;
        private String label;
    }

    @Data
    public static class ReviewCheckRequest {
        private BgvCheckStatus status;
        private String reviewerNotes;
    }

    @Data
    public static class SubmitCheckRequest {
        private String evidenceUrl;
        private String candidateNotes;
    }
}
