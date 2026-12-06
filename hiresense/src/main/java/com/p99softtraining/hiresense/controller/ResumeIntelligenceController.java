package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.response.CandidateProfileResponse;
import com.p99softtraining.hiresense.service.ResumeStorageService;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class ResumeIntelligenceController {

    private final ResumeIntelligenceService resumeIntelligenceService;
    private final ResumeStorageService resumeStorageService;

    @PostMapping("/api/v1/candidates/{candidateId}/parse-resume")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CandidateProfileResponse> parseResume(
            @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(
                resumeIntelligenceService.parseResume(candidateId)
        );
    }

    @GetMapping("/api/v1/candidates/{candidateId}/profile")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER')")
    public ResponseEntity<CandidateProfileResponse> getProfile(
            @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(
                resumeIntelligenceService.getProfile(candidateId)
        );
    }

    @GetMapping("/api/v1/resumes/{filename}")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER', 'CANDIDATE')")
    public ResponseEntity<byte[]> downloadUploadedResume(@PathVariable String filename) throws Exception {
        byte[] bytes = resumeStorageService.loadByFilename(filename);
        MediaType mediaType = filename.toLowerCase().endsWith(".pdf")
                ? MediaType.APPLICATION_PDF
                : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(bytes);
    }
}
