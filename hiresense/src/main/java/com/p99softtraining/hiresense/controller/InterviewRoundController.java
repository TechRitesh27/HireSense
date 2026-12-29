package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.AutoShortlistRequest;
import com.p99softtraining.hiresense.dto.request.BulkRoundScoreRequest;
import com.p99softtraining.hiresense.dto.request.CreateInterviewRoundRequest;
import com.p99softtraining.hiresense.dto.request.ShortlistCandidatesRequest;
import com.p99softtraining.hiresense.dto.response.InterviewRoundResponse;
import com.p99softtraining.hiresense.service.InterviewRoundService;
import jakarta.validation.Valid;
import com.p99softtraining.hiresense.service.RoundDecisionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring-drives/{hiringDriveId}/rounds")
@RequiredArgsConstructor
public class InterviewRoundController {

    private final InterviewRoundService interviewRoundService;

    private final RoundDecisionService decisions;

    @GetMapping("/{roundId}/decisions")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public List<RoundDecisionService.Row> review(@PathVariable UUID hiringDriveId, @PathVariable UUID roundId) {
        return decisions.review(hiringDriveId, roundId);
    }

    @PostMapping("/{roundId}/decisions")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public Map<String, Integer> apply(@PathVariable UUID hiringDriveId, @PathVariable UUID roundId,
                                     @Valid @RequestBody RoundDecisionService.Batch batch) {
        return decisions.apply(hiringDriveId, roundId, batch);
    }

    @PostMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<InterviewRoundResponse> createRound(
            @PathVariable UUID hiringDriveId,
            @Valid @RequestBody CreateInterviewRoundRequest request
    ) {
        return new ResponseEntity<>(
                interviewRoundService.createRound(hiringDriveId, request),
                HttpStatus.CREATED
        );
    }

    @PutMapping("/{roundId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<InterviewRoundResponse> updateRound(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @Valid @RequestBody CreateInterviewRoundRequest request
    ) {
        return ResponseEntity.ok(interviewRoundService.updateRound(hiringDriveId, roundId, request));
    }

    @DeleteMapping("/{roundId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Void> deleteRound(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId
    ) {
        interviewRoundService.deleteRound(hiringDriveId, roundId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER')")
    public ResponseEntity<List<InterviewRoundResponse>> getRounds(
            @PathVariable UUID hiringDriveId
    ) {
        return ResponseEntity.ok(
                interviewRoundService.getRoundsForHiringDrive(hiringDriveId)
        );
    }

    @PostMapping("/{roundId}/shortlist")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> shortlistCandidates(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @Valid @RequestBody ShortlistCandidatesRequest request
    ) {
        int shortlistedCount = interviewRoundService.shortlistCandidates(hiringDriveId, roundId, request);
        return ResponseEntity.ok(Map.of("shortlistedCount", shortlistedCount));
    }

    @PostMapping("/{roundId}/auto-shortlist")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> autoShortlistCandidates(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @RequestBody AutoShortlistRequest request
    ) {
        return ResponseEntity.ok(interviewRoundService.autoShortlistByCutoff(hiringDriveId, roundId, request));
    }

    @PostMapping("/{roundId}/scores")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> recordBulkRoundScores(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @Valid @RequestBody BulkRoundScoreRequest request
    ) {
        int savedCount = interviewRoundService.recordBulkRoundScores(hiringDriveId, roundId, request);
        return ResponseEntity.ok(Map.of("savedCount", savedCount));
    }

    @PostMapping("/{roundId}/invite")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> inviteCandidates(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId
    ) {
        int invitedCount = interviewRoundService.inviteCandidatesToRound(hiringDriveId, roundId);
        return ResponseEntity.ok(Map.of("invitedCount", invitedCount));
    }
}
