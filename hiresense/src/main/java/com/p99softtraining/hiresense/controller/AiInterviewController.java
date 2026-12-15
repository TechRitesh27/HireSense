package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.service.AiInterviewService;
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
public class AiInterviewController {

    private final AiInterviewService aiInterviewService;

    @PostMapping("/candidate/ai-interviews/rounds/{roundId}/start")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> startOrResume(@PathVariable UUID roundId) {
        return ResponseEntity.ok(aiInterviewService.startOrResumeForCandidate(roundId));
    }

    @PostMapping("/candidate/ai-interviews/sessions/{sessionId}/answer")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> submitAnswer(
            @PathVariable UUID sessionId,
            @RequestBody SubmitAnswerRequest req
    ) {
        return ResponseEntity.ok(aiInterviewService.submitAnswer(sessionId, req.getAnswer()));
    }

    @PostMapping("/candidate/ai-interviews/sessions/{sessionId}/finish")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> finishEarly(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(aiInterviewService.finishEarly(sessionId));
    }

    @GetMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/ai-interviews")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getAdminTranscripts(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(aiInterviewService.getAdminTranscripts(hiringDriveId, candidateId));
    }

    @Data
    public static class SubmitAnswerRequest {
        private String answer;
    }
}
