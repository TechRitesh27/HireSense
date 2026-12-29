package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.BgvCase;
import com.p99softtraining.hiresense.entity.BgvCheck;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.BgvCaseStatus;
import com.p99softtraining.hiresense.enums.BgvCheckStatus;
import com.p99softtraining.hiresense.enums.BgvCheckType;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.BgvCaseRepository;
import com.p99softtraining.hiresense.repository.BgvCheckRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BgvService {

    private final BgvCaseRepository bgvCaseRepository;
    private final BgvCheckRepository bgvCheckRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final SecurityService securityService;
    private final PermissionService permissions;
    private final EmailQueueService emailQueueService;
    private final ActivityLogService activityLogService;

    public record BgvCheckInput(BgvCheckType checkType, String label) {}

    @Transactional
    public Map<String, Object> initiateBgvForDrive(UUID hiringDriveId, UUID candidateId, boolean sendEmail) {
        return initiateBgvForDrive(hiringDriveId, candidateId, sendEmail, null);
    }

    @Transactional
    public Map<String, Object> initiateBgvForDrive(
            UUID hiringDriveId,
            UUID candidateId,
            boolean sendEmail,
            List<BgvCheckInput> customChecks
    ) {
        permissions.requirePermission(securityService.getCurrentUser(),com.p99softtraining.hiresense.enums.Permission.BGV_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!drive.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!candidate.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Candidate not found in drive");
        }

        BgvCase bgvCase = ensureBgvCaseExists(company, drive, candidate, customChecks);
        User current = securityService.getCurrentUser();
        activityLogService.record(company, current, "BGV", "BGV_INITIATED", "CANDIDATE", candidate.getId().toString(),
                "Initiated BGV for " + candidate.getFullName() + " (" + drive.getTitle() + ")", null);
        if (sendEmail && candidate.getEmail() != null && !candidate.getEmail().isBlank()) {
            emailQueueService.enqueueHiringEmail(
                    candidate.getId(),
                    candidate.getEmail(),
                    candidate.getFullName(),
                    "Background Verification Initiated — " + drive.getTitle(),
                    "Hi " + candidate.getFullName() + ",\n\n" +
                            "Your Background Verification (BGV) has been initiated for " + drive.getTitle() + " at " + company.getName() + ".\n" +
                            "Please log in to your Candidate Portal → Background Verification to upload the required documents.\n\n" +
                            "Best regards,\n" + company.getName() + " Hiring Team"
            );
        }
        return toMap(bgvCase);
    }

    @Transactional
    public BgvCase ensureBgvCaseExists(Company company, HiringDrive drive, Candidate candidate) {
        return ensureBgvCaseExists(company, drive, candidate, null);
    }

    @Transactional
    public BgvCase ensureBgvCaseExists(
            Company company,
            HiringDrive drive,
            Candidate candidate,
            List<BgvCheckInput> customChecks
    ) {
        return bgvCaseRepository.findByHiringDriveIdAndCandidateId(drive.getId(), candidate.getId())
                .orElseGet(() -> {
                    BgvCase c = new BgvCase();
                    c.setCompany(company);
                    c.setHiringDrive(drive);
                    c.setCandidate(candidate);
                    c.setStatus(BgvCaseStatus.AWAITING_CANDIDATE);
                    BgvCase saved = bgvCaseRepository.save(c);

                    List<BgvCheck> checks = new ArrayList<>();
                    if (customChecks != null && !customChecks.isEmpty()) {
                        for (BgvCheckInput item : customChecks) {
                            if (item == null || item.label() == null || item.label().isBlank()) continue;
                            BgvCheckType type = item.checkType() != null ? item.checkType() : BgvCheckType.CUSTOM;
                            checks.add(buildCheck(saved, type, item.label().trim()));
                        }
                    }
                    if (checks.isEmpty()) {
                        checks.add(buildCheck(saved, BgvCheckType.IDENTITY_KYC, "Identity & KYC (Government ID / PAN / Passport)"));
                        checks.add(buildCheck(saved, BgvCheckType.EDUCATION, "Academic Verification (Degree & Final Marksheets)"));
                        if ("EXPERIENCED".equalsIgnoreCase(candidate.getExperienceType())) {
                            checks.add(buildCheck(saved, BgvCheckType.EMPLOYMENT_HISTORY, "Previous Employment (Offer/Relieving Letter & HR Contact)"));
                        }
                        checks.add(buildCheck(saved, BgvCheckType.ADDRESS_VERIFICATION, "Current Address Proof"));
                    }
                    bgvCheckRepository.saveAll(checks);
                    return saved;
                });
    }

    @Transactional
    public Map<String, Object> addCheckToCase(UUID hiringDriveId, UUID candidateId, BgvCheckType checkType, String label) {
        if (label == null || label.isBlank()) {
            throw new IllegalArgumentException("Check label is required.");
        }
        permissions.requirePermission(securityService.getCurrentUser(),com.p99softtraining.hiresense.enums.Permission.BGV_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        User current = securityService.getCurrentUser();
        BgvCase bgvCase = bgvCaseRepository.findByHiringDriveIdAndCandidateId(hiringDriveId, candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("BGV case not found. Initiate BGV first."));
        if (!bgvCase.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        BgvCheck check = buildCheck(bgvCase, checkType != null ? checkType : BgvCheckType.CUSTOM, label.trim());
        bgvCheckRepository.save(check);
        recomputeCaseStatus(bgvCase);
        activityLogService.record(company, current, "BGV", "BGV_CHECK_ADDED", "BGV_CHECK", check.getId().toString(),
                "Added BGV check '" + check.getLabel() + "' for " + bgvCase.getCandidate().getFullName(), null);
        return toMap(bgvCase);
    }

    @Transactional
    public Map<String, Object> removeCheckFromCase(UUID hiringDriveId, UUID checkId) {
        permissions.requirePermission(securityService.getCurrentUser(),com.p99softtraining.hiresense.enums.Permission.BGV_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        User current = securityService.getCurrentUser();
        BgvCheck check = bgvCheckRepository.findById(checkId)
                .orElseThrow(() -> new ResourceNotFoundException("BGV check not found"));
        BgvCase bgvCase = check.getBgvCase();
        if (!bgvCase.getCompany().getId().equals(company.getId())
                || !bgvCase.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new AccessDeniedException("Access denied");
        }
        String label = check.getLabel();
        bgvCheckRepository.delete(check);
        recomputeCaseStatus(bgvCase);
        activityLogService.record(company, current, "BGV", "BGV_CHECK_REMOVED", "CANDIDATE", bgvCase.getCandidate().getId().toString(),
                "Removed BGV check '" + label + "' for " + bgvCase.getCandidate().getFullName(), null);
        return toMap(bgvCase);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAdminBgvCase(UUID hiringDriveId, UUID candidateId) {
        permissions.requirePermission(securityService.getCurrentUser(),com.p99softtraining.hiresense.enums.Permission.BGV_VIEW);
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!drive.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        return bgvCaseRepository.findByHiringDriveIdAndCandidateId(hiringDriveId, candidateId)
                .map(this::toMap)
                .orElse(null);
    }

    @Transactional
    public Map<String, Object> reviewCheck(UUID hiringDriveId, UUID checkId, BgvCheckStatus status, String reviewerNotes) {
        permissions.requirePermission(securityService.getCurrentUser(),com.p99softtraining.hiresense.enums.Permission.BGV_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        User reviewer = securityService.getCurrentUser();
        BgvCheck check = bgvCheckRepository.findById(checkId)
                .orElseThrow(() -> new ResourceNotFoundException("BGV check not found"));
        BgvCase bgvCase = check.getBgvCase();
        if (!bgvCase.getCompany().getId().equals(company.getId())
                || !bgvCase.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new AccessDeniedException("Access denied");
        }

        if (status == null || (status == BgvCheckStatus.VERIFIED && (check.getEvidenceUrl() == null || check.getEvidenceUrl().isBlank())))
            throw new IllegalArgumentException("Review the uploaded document before marking it verified.");
        check.setStatus(status);
        check.setReviewerNotes(reviewerNotes);
        check.setVerifiedBy(reviewer.getId());
        check.setVerifiedAt(LocalDateTime.now());
        bgvCheckRepository.save(check);

        recomputeCaseStatus(bgvCase);
        activityLogService.record(company, reviewer, "BGV", "BGV_CHECK_REVIEWED", "BGV_CHECK", check.getId().toString(),
                "Marked '" + check.getLabel() + "' as " + status.name() + " for " + bgvCase.getCandidate().getFullName(), null);
        return toMap(bgvCase);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getMyBgvCases() {
        User user = securityService.getCurrentUser();
        List<Candidate> myCandidates = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail());
        if (myCandidates.isEmpty()) return List.of();
        List<UUID> ids = myCandidates.stream().map(Candidate::getId).toList();
        return bgvCaseRepository.findByCandidateIdInOrderByCreatedAtDesc(ids).stream()
                .map(this::toMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> submitCandidateCheck(UUID checkId, String evidenceUrl, String candidateNotes) {
        User user = securityService.getCurrentUser();
        BgvCheck check = bgvCheckRepository.findById(checkId)
                .orElseThrow(() -> new ResourceNotFoundException("BGV check not found"));
        BgvCase bgvCase = check.getBgvCase();
        if (!bgvCase.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }

        if (check.getStatus() != BgvCheckStatus.PENDING && check.getStatus() != BgvCheckStatus.DISCREPANCY)
            throw new IllegalStateException("This document has already been submitted.");
        check.setVerifiedAt(null);
        check.setVerifiedBy(null);
        check.setEvidenceUrl(evidenceUrl);
        check.setCandidateNotes(candidateNotes);
        check.setStatus(BgvCheckStatus.SUBMITTED);
        bgvCheckRepository.save(check);

        recomputeCaseStatus(bgvCase);
        activityLogService.record(bgvCase.getCompany(), user, "BGV", "BGV_PROOF_SUBMITTED", "BGV_CHECK", check.getId().toString(),
                user.getFullName() + " submitted proof for '" + check.getLabel() + "'", null);
        return toMap(bgvCase);
    }

    private void recomputeCaseStatus(BgvCase bgvCase) {
        List<BgvCheck> checks = bgvCheckRepository.findByBgvCaseIdOrderByCreatedAtAsc(bgvCase.getId());
        boolean allVerified = !checks.isEmpty() && checks.stream().allMatch(c -> c.getStatus() == BgvCheckStatus.VERIFIED);
        boolean anyFailed = checks.stream().anyMatch(c -> c.getStatus() == BgvCheckStatus.FAILED);
        boolean anyDiscrepancy = checks.stream().anyMatch(c -> c.getStatus() == BgvCheckStatus.DISCREPANCY);
        boolean anySubmittedOrReview = checks.stream().anyMatch(c ->
                c.getStatus() == BgvCheckStatus.SUBMITTED || c.getStatus() == BgvCheckStatus.IN_REVIEW || c.getStatus() == BgvCheckStatus.VERIFIED);

        if (!allVerified) bgvCase.setCompletedAt(null);
        if (allVerified) {
            bgvCase.setStatus(BgvCaseStatus.VERIFIED);
            bgvCase.setCompletedAt(LocalDateTime.now());
        } else if (anyFailed) {
            bgvCase.setStatus(BgvCaseStatus.FAILED);
        } else if (anyDiscrepancy) {
            bgvCase.setStatus(BgvCaseStatus.DISCREPANCY_FOUND);
        } else if (anySubmittedOrReview) {
            bgvCase.setStatus(BgvCaseStatus.IN_REVIEW);
        } else {
            bgvCase.setStatus(BgvCaseStatus.AWAITING_CANDIDATE);
        }
        bgvCaseRepository.save(bgvCase);
    }

    private BgvCheck buildCheck(BgvCase bgvCase, BgvCheckType type, String label) {
        BgvCheck check = new BgvCheck();
        check.setBgvCase(bgvCase);
        check.setCheckType(type);
        check.setLabel(label);
        check.setStatus(BgvCheckStatus.PENDING);
        return check;
    }

    private Map<String, Object> toMap(BgvCase c) {
        List<BgvCheck> checks = bgvCheckRepository.findByBgvCaseIdOrderByCreatedAtAsc(c.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("hiringDriveId", c.getHiringDrive().getId());
        m.put("hiringDriveTitle", c.getHiringDrive().getTitle());
        m.put("companyName", c.getCompany().getName());
        m.put("candidateId", c.getCandidate().getId());
        m.put("candidateName", c.getCandidate().getFullName());
        m.put("status", c.getStatus().name());
        m.put("overallNotes", c.getOverallNotes());
        m.put("completedAt", c.getCompletedAt());
        m.put("createdAt", c.getCreatedAt());
        m.put("checks", checks.stream().map(ch -> {
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("id", ch.getId());
            cm.put("checkType", ch.getCheckType().name());
            cm.put("label", ch.getLabel());
            cm.put("status", ch.getStatus().name());
            cm.put("evidenceUrl", ch.getEvidenceUrl());
            cm.put("candidateNotes", ch.getCandidateNotes());
            cm.put("reviewerNotes", ch.getReviewerNotes());
            cm.put("verifiedAt", ch.getVerifiedAt());
            return cm;
        }).toList());
        return m;
    }
}
