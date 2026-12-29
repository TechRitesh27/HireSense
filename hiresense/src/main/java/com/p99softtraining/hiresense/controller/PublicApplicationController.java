package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.CustomFormField;
import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.ResendOtpRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.PublicDriveResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.EmailVerification;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.OtpCooldownException;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EmailVerificationRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.ResumeStorageService;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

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

    private final com.p99softtraining.hiresense.service.BadgeService badges;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final EmailVerificationRepository emailVerificationRepository;
    private final EmailQueueService emailQueueService;
    private final ResumeStorageService resumeStorageService;
    private final ResumeIntelligenceService resumeIntelligenceService;
    private final CandidateMapper candidateMapper;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long OTP_RESEND_COOLDOWN_SECONDS = 60L;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @GetMapping("/drives")
    public ResponseEntity<List<PublicDriveResponse>> getPublishedDrives() {
        var drives = hiringDriveRepository.findAll().stream()
                .filter(d -> d.getStatus() == HiringDriveStatus.ACTIVE && d.isPublishedToBoard())
                .toList();
        var verified = badges.companies(drives.stream().map(d -> d.getCompany().getId()).distinct().toList());
        var published = drives.stream().map(d -> toPublicDrive(d, verified.get(d.getCompany().getId()))).toList();
        return ResponseEntity.ok(published);
    }

    @GetMapping("/drives/{slug}")
    public ResponseEntity<PublicDriveResponse> getPublicDrive(@PathVariable String slug) {
        HiringDrive drive = resolveActivePublicDrive(slug);
        var company = drive.getCompany().getId();
        return ResponseEntity.ok(toPublicDrive(drive, badges.companies(List.of(company)).get(company)));
    }

    @GetMapping("/drives/{slug}/check-email")
    public ResponseEntity<Map<String, Boolean>> checkEmailAlreadyApplied(
            @PathVariable String slug,
            @RequestParam("email") String email
    ) {
        HiringDrive drive = resolveActivePublicDrive(slug);
        String normalized = email != null ? email.trim().toLowerCase() : "";
        boolean alreadyApplied = !normalized.isBlank()
                && candidateRepository.existsByHiringDriveIdAndEmailIgnoreCase(drive.getId(), normalized);
        return ResponseEntity.ok(Map.of("alreadyApplied", alreadyApplied));
    }

    @PostMapping("/otp/send")
    public ResponseEntity<Map<String, Object>> sendApplicantOtp(@Valid @RequestBody ResendOtpRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (request.getDriveSlug() != null && !request.getDriveSlug().isBlank()) {
            HiringDrive drive = resolveActivePublicDrive(request.getDriveSlug().trim());
            if (candidateRepository.existsByHiringDriveIdAndEmailIgnoreCase(drive.getId(), email)) {
                throw new ResourceAlreadyExistsException(
                        "You have already applied for this job posting with this email.");
            }
        }
        LocalDateTime now = LocalDateTime.now();

        emailVerificationRepository.findTopByEmailIgnoreCaseOrderByCreatedAtDesc(email)
                .ifPresent(latest -> {
                    LocalDateTime allowedAt = latest.getCreatedAt().plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
                    if (allowedAt.isAfter(now)) {
                        long remaining = Math.max(1L, java.time.temporal.ChronoUnit.SECONDS.between(now, allowedAt));
                        throw new OtpCooldownException(
                                "Please wait " + remaining + "s before requesting a new OTP.", remaining);
                    }
                });

        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));

        EmailVerification ev = new EmailVerification();
        ev.setEmail(email);
        ev.setOtpCode(otp);
        ev.setExpiresAt(now.plusMinutes(10));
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
                "message", "A 6-digit verification OTP has been queued for " + email,
                "resendAfterSeconds", OTP_RESEND_COOLDOWN_SECONDS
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

    @PostMapping("/resumes/upload")
    public ResponseEntity<Map<String, String>> uploadPublicResume(@RequestParam("file") MultipartFile file) {
        try {
            String resumeUri = resumeStorageService.store(file);
            return new ResponseEntity<>(Map.of(
                    "resumeUrl", resumeUri,
                    "fileName", file.getOriginalFilename() != null ? file.getOriginalFilename() : "resume"
            ), HttpStatus.CREATED);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to store uploaded resume: " + e.getMessage(), e);
        }
    }

    @GetMapping("/resumes/{filename}")
    public ResponseEntity<byte[]> previewPublicResume(@PathVariable String filename) {
        try {
            byte[] bytes = resumeStorageService.loadByFilename(filename);
            String lower = filename.toLowerCase();
            org.springframework.http.MediaType mediaType = lower.endsWith(".pdf")
                    ? org.springframework.http.MediaType.APPLICATION_PDF
                    : lower.endsWith(".docx")
                    ? org.springframework.http.MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document")
                    : org.springframework.http.MediaType.APPLICATION_OCTET_STREAM;
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                    .body(bytes);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to load resume: " + e.getMessage(), e);
        }
    }

    @DeleteMapping("/resumes/{filename}")
    public ResponseEntity<Void> deletePublicResume(@PathVariable String filename) {
        try {
            resumeStorageService.deleteByFilename(filename);
            return ResponseEntity.noContent().build();
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to delete resume: " + e.getMessage(), e);
        }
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

        if (candidateRepository.existsByHiringDriveIdAndEmailIgnoreCase(drive.getId(), email)) {
            throw new ResourceAlreadyExistsException(
                    "An application with this email has already been submitted for this hiring drive.");
        }

        request.setEmail(email);
        Candidate candidate = candidateMapper.toEntity(request, drive);
        Candidate saved = candidateRepository.save(candidate);
        if (saved.getResumeUrl() != null && !saved.getResumeUrl().isBlank()) {
            resumeIntelligenceService.parseResumeAsync(saved.getId());
        }
        return new ResponseEntity<>(candidateMapper.toResponse(saved), HttpStatus.CREATED);
    }

    private HiringDrive resolveActivePublicDrive(String slug) {
        HiringDrive drive = hiringDriveRepository.findByPublicSlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (drive.getStatus() != HiringDriveStatus.ACTIVE
                || !drive.isAcceptingApplications()
                || (drive.getEndDate() != null && drive.getEndDate().isBefore(java.time.LocalDate.now()))) {
            throw new IllegalStateException("This hiring drive is closed and no longer accepting applications.");
        }
        return drive;
    }

    private PublicDriveResponse toPublicDrive(HiringDrive drive, com.p99softtraining.hiresense.service.BadgeService.Badge badge) {
        return PublicDriveResponse.builder()
                .hiringDriveId(drive.getId())
                .title(drive.getTitle())
                .companyName(drive.getCompany().getName())
                .companyBadge(badge)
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
                .experienceRange(drive.getExperienceRange())
                .salaryRange(drive.getSalaryRange())
                .keyResponsibilities(drive.getKeyResponsibilities())
                .qualifications(drive.getQualifications())
                .otherDetails(drive.getOtherDetails())
                .customFields(deserializeCustomFields(drive.getCustomFieldsJson()))
                .build();
    }

    private List<CustomFormField> deserializeCustomFields(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<CustomFormField>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
