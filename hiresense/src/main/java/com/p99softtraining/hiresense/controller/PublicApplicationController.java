package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.PublicDriveResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Unauthenticated endpoints for the hosted HireFlow application form (/apply/:slug)
 * and external form webhooks (e.g., Google Forms Apps Script).
 */
@RestController
@RequestMapping("/api/v1/public/drives")
@RequiredArgsConstructor
public class PublicApplicationController {

    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final CandidateMapper candidateMapper;

    @GetMapping("/{slug}")
    public ResponseEntity<PublicDriveResponse> getPublicDrive(@PathVariable String slug) {
        HiringDrive drive = resolveActivePublicDrive(slug);
        return ResponseEntity.ok(PublicDriveResponse.builder()
                .hiringDriveId(drive.getId())
                .title(drive.getTitle())
                .companyName(drive.getCompany().getName())
                .description(drive.getDescription())
                .jobDescription(drive.getJobDescription())
                .requiredSkills(drive.getRequiredSkills())
                .publicSlug(drive.getPublicSlug())
                .build());
    }

    @PostMapping("/{slug}/apply")
    public ResponseEntity<CandidateResponse> submitApplication(
            @PathVariable String slug,
            @Valid @RequestBody CreateCandidateRequest request
    ) {
        HiringDrive drive = resolveActivePublicDrive(slug);

        if (candidateRepository.existsByHiringDriveIdAndEmail(drive.getId(), request.getEmail())) {
            throw new ResourceAlreadyExistsException(
                    "An application with this email has already been submitted for this hiring drive.");
        }

        Candidate candidate = candidateMapper.toEntity(request, drive);
        Candidate saved = candidateRepository.save(candidate);
        return new ResponseEntity<>(candidateMapper.toResponse(saved), HttpStatus.CREATED);
    }

    private HiringDrive resolveActivePublicDrive(String slug) {
        HiringDrive drive = hiringDriveRepository.findByPublicSlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (drive.getStatus() != HiringDriveStatus.ACTIVE) {
            throw new IllegalStateException("This hiring drive is not currently accepting applications.");
        }
        return drive;
    }
}
