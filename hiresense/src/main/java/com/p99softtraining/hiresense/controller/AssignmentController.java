package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.AssignCandidateRequest;
import com.p99softtraining.hiresense.dto.response.AssignedCandidateResponse;
import com.p99softtraining.hiresense.dto.response.AssignmentResponse;
import com.p99softtraining.hiresense.service.AssignmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class AssignmentController {

    private final AssignmentService assignmentService;

    /**
     * Assign one or more interviewers to a specific candidate in a hiring drive.
     * Only Company Admins can perform this action.
     */
    @PostMapping("/api/v1/hiring-drives/{hiringDriveId}/candidates/{candidateId}/assignments")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<AssignmentResponse>> assignInterviewers(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @Valid @RequestBody AssignCandidateRequest request
    ) {
        return new ResponseEntity<>(
                assignmentService.assignInterviewers(hiringDriveId, candidateId, request),
                HttpStatus.CREATED
        );
    }

    @PostMapping("/api/v1/hiring-drives/{hiringDriveId}/rounds/{roundId}/assign-interviewers")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Integer>> bulkAssignRoundInterviewers(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @RequestBody Map<String, Object> payload
    ) {
        @SuppressWarnings("unchecked")
        List<String> interviewerStrs = (List<String>) payload.get("interviewerIds");
        List<UUID> interviewerIds = interviewerStrs == null ? List.of()
                : interviewerStrs.stream().map(UUID::fromString).toList();

        @SuppressWarnings("unchecked")
        List<String> candidateStrs = (List<String>) payload.get("candidateIds");
        List<UUID> candidateIds = candidateStrs == null ? List.of()
                : candidateStrs.stream().map(UUID::fromString).toList();

        String mode = payload.get("mode") != null ? payload.get("mode").toString() : "ROUND_ROBIN";
        return ResponseEntity.ok(
                assignmentService.bulkAssignRoundInterviewers(hiringDriveId, roundId, interviewerIds, candidateIds, mode)
        );
    }

    /**
     * Get all interviewer-candidate assignments for a hiring drive.
     * Only Company Admins can view this.
     */
    @GetMapping("/api/v1/hiring-drives/{hiringDriveId}/assignments")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<AssignmentResponse>> getAssignmentsForHiringDrive(
            @PathVariable UUID hiringDriveId
    ) {
        return ResponseEntity.ok(
                assignmentService.getAssignmentsForHiringDrive(hiringDriveId)
        );
    }

    /**
     * Get all candidates assigned to the currently authenticated interviewer.
     * Only Interviewers can access this endpoint.
     */
    @GetMapping("/api/v1/interviewers/me/assignments")
    @PreAuthorize("hasRole('INTERVIEWER')")
    public ResponseEntity<List<AssignedCandidateResponse>> getMyAssignedCandidates() {
        return ResponseEntity.ok(
                assignmentService.getMyAssignedCandidates()
        );
    }

    /**
     * Remove a specific assignment.
     * Only Company Admins can perform this action.
     */
    @DeleteMapping("/api/v1/hiring-drives/{hiringDriveId}/candidates/{candidateId}/assignments/{assignmentId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Void> removeAssignment(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @PathVariable UUID assignmentId
    ) {
        assignmentService.removeAssignment(hiringDriveId, candidateId, assignmentId);
        return ResponseEntity.noContent().build();
    }
}
