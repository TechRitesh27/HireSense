package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.ResendOtpRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.PublicDriveResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.EmailVerification;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EmailVerificationRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.service.EmailQueueService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Unauthenticated endpoints for the public HireFlow job board (/),
 * OTP email verification before applying, and /apply/:slug submissions.
 */
@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
public class PublicApplicationController {

    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final EmailVerificationRepository emailVerificationRepository;
    private final EmailQueueService emailQueueService;
    private final CandidateMapper candidateMapper;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @GetMapping("/drives")
    public ResponseEntity<List<PublicDriveResponse>> getPublishedDrives() {
        List<PublicDriveResponse> published = hiringDriveRepository.findAll().stream()
                .filter(d -> d.getStatus() == HiringDriveStatus.ACTIVE && d.isPublishedToBoard())
                .map(this::toPublicDrive)
                .toList();
        return ResponseEntity.ok(published);
    }

    @GetMapping("/drives/{slug}")
    public ResponseEntity<PublicDriveResponse> getPublicDrive(@PathVariable String slug) {
        HiringDrive drive = resolveActivePublicDrive(slug);
        return ResponseEntity.ok(toPublicDrive(drive));
    }

    @PostMapping("/otp/send")
    public ResponseEntity<Map<String, String>> sendApplicantOtp(@Valid @RequestBody ResendOtpRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));

        EmailVerification ev = new EmailVerification();
        ev.setEmail(email);
        ev.setOtpCode(otp);
        ev.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        ev.setVerified(false);
        emailVerificationRepository.save(ev);

        emailQueueService.enqueue(
                null,
                email,
                email,
                "Your HireFlow Application Verification OTP",
                String.format(
                        "Hi,%n%nYour 6-digit verification OTP to apply on HireFlow is: %s%n%n" +
                        "This code expires in 10 minutes.%n%nBest regards,%nHireFlow Careers",
                        otp
                )
        );

        return ResponseEntity.ok(Map.of(
                "message", "A 6-digit verification OTP has been queued for " + email
        ));
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<Map<String, Object>> verifyApplicantOtp(@RequestBody Map<String, String> payload) {
        String email = payload.getOrDefault("email", "").trim().toLowerCase();
        String otpCode = payload.getOrDefault("otpCode", "").trim();

        if (email.isBlank() || otpCode.isBlank()) {
            throw new IllegalArgumentException("Email and 6-digit OTP are required.");
        }

        EmailVerification ev = emailVerificationRepository
                .findTopByEmailIgnoreCaseOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new IllegalArgumentException("No OTP found for this email. Please request a new OTP."));

        if (ev.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalStateException("OTP has expired. Please request a new one.");
        }

        if (!ev.getOtpCode().equals(otpCode)) {
            throw new IllegalArgumentException("Invalid 6-digit OTP.");
        }

        String token = UUID.randomUUID().toString();
        ev.setVerified(true);
        ev.setVerificationToken(token);
        emailVerificationRepository.save(ev);

        return ResponseEntity.ok(Map.of(
                "verified", true,
                "verificationToken", token
        ));
    }

    @PostMapping("/drives/{slug}/apply")
    public ResponseEntity<CandidateResponse> submitApplication(
            @PathVariable String slug,
            @Valid @RequestBody CreateCandidateRequest request
    ) {
        HiringDrive drive = resolveActivePublicDrive(slug);
        String email = request.getEmail().trim().toLowerCase();

        // Enforce email OTP verification when applying via the public portal
        if (request.getVerificationToken() == null || request.getVerificationToken().isBlank()) {
            throw new IllegalArgumentException("Please verify your email with the 6-digit OTP before submitting.");
        }

        EmailVerification verification = emailVerificationRepository
                .findByVerificationTokenAndEmailIgnoreCase(request.getVerificationToken().trim(), email)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired email verification token."));

        if (!verification.isVerified() || verification.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalStateException("Email verification has expired. Please verify your email again.");
        }

        if (candidateRepository.existsByHiringDriveIdAndEmail(drive.getId(), email)) {
            throw new ResourceAlreadyExistsException(
                    "An application with this email has already been submitted for this hiring drive.");
        }

        request.setEmail(email);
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

    private PublicDriveResponse toPublicDrive(HiringDrive drive) {
        return PublicDriveResponse.builder()
                .hiringDriveId(drive.getId())
                .title(drive.getTitle())
                .companyName(drive.getCompany().getName())
                .description(drive.getDescription())
                .jobDescription(drive.getJobDescription())
                .requiredSkills(drive.getRequiredSkills())
                .publicSlug(drive.getPublicSlug())
                .postTitle(drive.getPostTitle() != null && !drive.getPostTitle().isBlank()
                        ? drive.getPostTitle()
                        : drive.getTitle())
                .postSummary(drive.getPostSummary())
                .location(drive.getLocation())
                .employmentType(drive.getEmploymentType())
                .build();
    }
}
