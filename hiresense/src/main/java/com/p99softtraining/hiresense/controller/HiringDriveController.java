package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.CreateHiringDriveRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDrivePostRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDriveStatusRequest;
import com.p99softtraining.hiresense.dto.response.DriveOperationsResponse;
import com.p99softtraining.hiresense.dto.response.HiringDriveResponse;
import com.p99softtraining.hiresense.service.HiringDriveService;
import jakarta.validation.Valid;
import com.p99softtraining.hiresense.service.DirectoryService;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring-drives")
@RequiredArgsConstructor
public class HiringDriveController {

    private final HiringDriveService hiringDriveService;

    @PostMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<HiringDriveResponse> createHiringDrive(
            @Valid @RequestBody CreateHiringDriveRequest request
    ) {

        return new ResponseEntity<>(
                hiringDriveService.createHiringDrive(request),
                HttpStatus.CREATED
        );
    }

    @GetMapping("/page")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER')")
    public DirectoryService.Page<HiringDriveResponse> search(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="12") int size, @RequestParam(defaultValue="") String q,
            @RequestParam(required=false) HiringDriveStatus status, @RequestParam(required=false) UUID id) {
        return hiringDriveService.searchDrives(new DirectoryService.Search(page,size,q),status,id);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'INTERVIEWER')")
    public ResponseEntity<List<HiringDriveResponse>> getHiringDrives() {

        return ResponseEntity.ok(
                hiringDriveService.getHiringDrivesForCurrentCompany()
        );
    }

    @PatchMapping("/{hiringDriveId}/status")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<HiringDriveResponse> updateStatus(
            @PathVariable UUID hiringDriveId,
            @Valid @RequestBody UpdateHiringDriveStatusRequest request
    ) {
        return ResponseEntity.ok(
                hiringDriveService.updateStatus(hiringDriveId, request)
        );
    }

    @PatchMapping("/{hiringDriveId}/post")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<HiringDriveResponse> updatePost(
            @PathVariable UUID hiringDriveId,
            @RequestBody UpdateHiringDrivePostRequest request
    ) {
        return ResponseEntity.ok(
                hiringDriveService.updatePost(hiringDriveId, request)
        );
    }

    @PatchMapping("/{hiringDriveId}/applications-status")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<HiringDriveResponse> updateApplicationsStatus(
            @PathVariable UUID hiringDriveId,
            @RequestParam("accepting") boolean accepting
    ) {
        return ResponseEntity.ok(
                hiringDriveService.updateAcceptingApplications(hiringDriveId, accepting)
        );
    }

    @GetMapping("/{hiringDriveId}/operations")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<DriveOperationsResponse> getDriveOperations(
            @PathVariable UUID hiringDriveId
    ) {
        return ResponseEntity.ok(
                hiringDriveService.getDriveOperations(hiringDriveId)
        );
    }

    @PostMapping("/suggest-skills")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<String>> suggestSkills(
            @RequestBody(required = false) Map<String, String> payload
    ) {
        String title = payload != null ? payload.get("title") : null;
        String jobDescription = payload != null ? payload.get("jobDescription") : null;
        String query = payload != null ? payload.get("query") : null;
        return ResponseEntity.ok(
                hiringDriveService.suggestRequiredSkills(title, jobDescription, query)
        );
    }
}
