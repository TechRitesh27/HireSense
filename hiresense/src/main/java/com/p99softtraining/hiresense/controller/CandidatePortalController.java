package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.service.CodingProblems;
import com.p99softtraining.hiresense.service.CodingReviewService;
import com.p99softtraining.hiresense.dto.EducationEntry;
import com.p99softtraining.hiresense.dto.ExperienceEntry;
import com.p99softtraining.hiresense.dto.request.CandidateProfileUpdateRequest;
import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest;
import com.p99softtraining.hiresense.dto.request.SubmitAssessmentRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.PublicDriveResponse;
import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.repository.*;
import com.p99softtraining.hiresense.service.CodeRunnerService;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import com.p99softtraining.hiresense.service.SecurityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;

@RestController
@RequestMapping("/api/v1/candidate-portal")
@RequiredArgsConstructor
public class CandidatePortalController {

    private final SecurityService securityService;
    private final ResumeIntelligenceService resumeIntelligenceService;
    private final CandidateRepository candidateRepository;
    private final CandidateAccountProfileRepository accountProfileRepository;
    private final UserRepository userRepository;
    private final CandidateMapper candidateMapper;
    private final HiringDriveRepository hiringDriveRepository;
    private final InterviewRoundRepository roundRepository;
    private final RoundAssessmentRepository assessmentRepository;
    private final AssessmentSubmissionRepository submissionRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final AiInterviewSessionRepository aiInterviewSessionRepository;
    private final CodeRunnerService codeRunnerService;
    private final com.p99softtraining.hiresense.service.BadgeService badges;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @org.springframework.beans.factory.annotation.Value("${app.timezone:Asia/Kolkata}")
    private String appTimezone;

    private LocalDateTime currentLocalTime() {
        return LocalDateTime.now(ZoneId.of(appTimezone));
    }

    @GetMapping("/profile")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional
    public ResponseEntity<Map<String, Object>> getMyProfile() {
        User user = securityService.getCurrentUser();
        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> hydrateProfileFromLatestApplication(user));
        return ResponseEntity.ok(mapProfile(user, profile));
    }

    @PutMapping("/profile")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateMyProfile(
            @Valid @RequestBody CandidateProfileUpdateRequest request
    ) {
        User user = securityService.getCurrentUser();
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            user.setFullName(request.getFullName().trim());
            userRepository.save(user);
        }

        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    CandidateAccountProfile p = new CandidateAccountProfile();
                    p.setUser(user);
                    return p;
                });

        if (request.getCareer() != null) profile.setCareer(request.getCareer());
        profile.setPhone(request.getPhone());
        profile.setExperienceType(request.getExperienceType() != null ? request.getExperienceType() : "FRESHER");
        profile.setExperienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0.0);
        profile.setCurrentCompany(request.getCurrentCompany());
        profile.setCurrentRole(request.getCurrentRole());
        profile.setCollegeName(request.getCollegeName());
        profile.setDegree(request.getDegree());
        profile.setBranch(request.getBranch());
        profile.setGraduationYear(request.getGraduationYear());
        if (request.getShareTrackRecord() != null) {
            profile.setShareTrackRecord(request.getShareTrackRecord());
        }
        if (request.getEducations() != null) {
            try {
                profile.setEducationJson(objectMapper.writeValueAsString(request.getEducations()));
                if (!request.getEducations().isEmpty()) {
                    EducationEntry first = request.getEducations().get(0);
                    profile.setCollegeName(first.getCollegeName());
                    profile.setDegree(first.getDegree());
                    profile.setBranch(first.getBranch());
                    profile.setGraduationYear(first.getGraduationYear());
                } else {
                    profile.setCollegeName(null);
                    profile.setDegree(null);
                    profile.setBranch(null);
                    profile.setGraduationYear(null);
                }
            } catch (Exception ignored) {
            }
        }
        if (request.getExperiences() != null) {
            try {
                profile.setExperienceJson(objectMapper.writeValueAsString(request.getExperiences()));
                if (!request.getExperiences().isEmpty()) {
                    ExperienceEntry first = request.getExperiences().get(0);
                    profile.setCurrentCompany(first.getCompany());
                    profile.setCurrentRole(first.getJobRole());
                    double total = request.getExperiences().stream()
                            .mapToDouble(e -> e.getYears() != null ? e.getYears() : 0.0)
                            .sum();
                    profile.setExperienceYears(total);
                } else {
                    profile.setCurrentCompany(null);
                    profile.setCurrentRole(null);
                    profile.setExperienceYears(0.0);
                }
            } catch (Exception ignored) {
            }
        }
        if (request.getResumeUrl() != null) {
            String trimmed = request.getResumeUrl().trim();
            profile.setResumeUrl(trimmed.isEmpty() ? null : trimmed);
        }
        if (request.getResumeFileName() != null) {
            String trimmedName = request.getResumeFileName().trim();
            profile.setResumeFileName(trimmedName.isEmpty() ? null : trimmedName);
        }

        CandidateAccountProfile saved = accountProfileRepository.save(profile);
        return ResponseEntity.ok(mapProfile(user, saved));
    }

    @DeleteMapping("/profile/resume")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteMyProfileResume() {
        User user = securityService.getCurrentUser();
        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    CandidateAccountProfile p = new CandidateAccountProfile();
                    p.setUser(user);
                    return p;
                });
        profile.setResumeUrl(null);
        profile.setResumeFileName(null);
        CandidateAccountProfile saved = accountProfileRepository.save(profile);
        return ResponseEntity.ok(mapProfile(user, saved));
    }

    @PostMapping("/apply/{slug}")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional
    public ResponseEntity<CandidateResponse> applyAuthenticated(
            @PathVariable String slug,
            @Valid @RequestBody CreateCandidateRequest request
    ) {
        User user = securityService.getCurrentUser();
        HiringDrive drive = hiringDriveRepository.findByPublicSlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (drive.getStatus() != HiringDriveStatus.ACTIVE
                || !drive.isAcceptingApplications()
                || (drive.getEndDate() != null && drive.getEndDate().isBefore(java.time.LocalDate.now()))) {
            throw new IllegalStateException("This hiring drive is closed and no longer accepting applications.");
        }

        String email = user.getEmail().trim().toLowerCase();
        if (candidateRepository.existsByHiringDriveIdAndEmailIgnoreCase(drive.getId(), email)) {
            throw new ResourceAlreadyExistsException("You have already applied to this hiring drive.");
        }

        request.setEmail(email);
        if (request.getFullName() == null || request.getFullName().isBlank()) {
            request.setFullName(user.getFullName());
        }

        Candidate candidate = candidateMapper.toEntity(request, drive);
        // Capture only what the applicant chose to include. Later profile edits stay private.
        candidate.setCareer(request.getCareer());
        Candidate saved = candidateRepository.save(candidate);
        if (request.isShareIdentity()) badges.share(saved);

        // Also sync/save to reusable CandidateAccountProfile so future applies are 1-click!
        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    CandidateAccountProfile p = new CandidateAccountProfile();
                    p.setUser(user);
                    return p;
                });
        profile.setPhone(saved.getPhone());
        profile.setExperienceType(saved.getExperienceType());
        profile.setExperienceYears(saved.getExperienceYears());
        profile.setCurrentCompany(saved.getCurrentCompany());
        profile.setCurrentRole(saved.getCurrentRole());
        profile.setCollegeName(saved.getCollegeName());
        profile.setDegree(saved.getDegree());
        profile.setBranch(saved.getBranch());
        profile.setGraduationYear(saved.getGraduationYear());
        profile.setEducationJson(saved.getEducationJson());
        profile.setExperienceJson(saved.getExperienceJson());
        profile.setResumeUrl(saved.getResumeUrl());
        accountProfileRepository.save(profile);

        if (saved.getResumeUrl() != null && !saved.getResumeUrl().isBlank()) {
            UUID savedId = saved.getId();
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    resumeIntelligenceService.parseResumeAsync(savedId);
                }
            });
        }

        return new ResponseEntity<>(candidateMapper.toResponse(saved), HttpStatus.CREATED);
    }

    private CandidateAccountProfile hydrateProfileFromLatestApplication(User user) {
        CandidateAccountProfile profile = new CandidateAccountProfile();
        profile.setUser(user);
        candidateRepository.findFirstByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail())
                .ifPresent(latest -> {
                    profile.setPhone(latest.getPhone());
                    profile.setExperienceType(latest.getExperienceType());
                    profile.setExperienceYears(latest.getExperienceYears());
                    profile.setCurrentCompany(latest.getCurrentCompany());
                    profile.setCurrentRole(latest.getCurrentRole());
                    profile.setCollegeName(latest.getCollegeName());
                    profile.setDegree(latest.getDegree());
                    profile.setBranch(latest.getBranch());
                    profile.setGraduationYear(latest.getGraduationYear());
                    profile.setEducationJson(latest.getEducationJson());
                    profile.setExperienceJson(latest.getExperienceJson());
                    profile.setResumeUrl(latest.getResumeUrl());
                    accountProfileRepository.save(profile);
                });
        return profile;
    }

    private Map<String, Object> mapProfile(User user, CandidateAccountProfile p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("fullName", user.getFullName());
        m.put("email", user.getEmail());
        m.put("career",p.getCareer());
        m.put("emailVerified", user.isEmailVerified());
        m.put("identityBadge", badges.identity(user));
        m.put("phone", p.getPhone() != null ? p.getPhone() : "");
        m.put("experienceType", p.getExperienceType() != null ? p.getExperienceType() : "FRESHER");
        m.put("experienceYears", p.getExperienceYears() != null ? p.getExperienceYears() : 0.0);
        m.put("currentCompany", p.getCurrentCompany() != null ? p.getCurrentCompany() : "");
        m.put("currentRole", p.getCurrentRole() != null ? p.getCurrentRole() : "");
        m.put("collegeName", p.getCollegeName() != null ? p.getCollegeName() : "");
        m.put("degree", p.getDegree() != null ? p.getDegree() : "");
        m.put("branch", p.getBranch() != null ? p.getBranch() : "");
        m.put("graduationYear", p.getGraduationYear());
        m.put("resumeUrl", p.getResumeUrl() != null ? p.getResumeUrl() : "");
        m.put("resumeFileName", p.getResumeFileName() != null ? p.getResumeFileName() : "");
        m.put("educations", parseJsonList(p.getEducationJson(), new TypeReference<List<EducationEntry>>() {}));
        m.put("experiences", parseJsonList(p.getExperienceJson(), new TypeReference<List<ExperienceEntry>>() {}));
        m.put("shareTrackRecord", p.isShareTrackRecord());
        m.put("trackRecordPreview", computeTrackRecord(user.getEmail()));
        return m;
    }

    private Map<String, Object> computeTrackRecord(String email) {
        var totals = candidateRepository.trackRecord(email);
        Double avg = totals.get("averageScore", Double.class);
        Double best = totals.get("bestScore", Double.class);
        return Map.of("drivesParticipated", totals.get("applications"), "roundsEvaluated", totals.get("evaluated"),
                "averageScore", avg == null ? 0.0 : Math.round(avg * 10.0) / 10.0,
                "bestScore", best == null ? 0.0 : best);
    }

    private <T> List<T> parseJsonList(String json, TypeReference<List<T>> typeRef) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, typeRef);
        } catch (Exception e) {
            return List.of();
        }
    }

    @GetMapping("/applications")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getMyApplications() {
        User currentUser = securityService.getCurrentUser();
        List<Candidate> applications = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(currentUser.getEmail());

        List<Map<String, Object>> result = new ArrayList<>();
        for (Candidate c : applications) {
            HiringDrive drive = c.getHiringDrive();
            List<InterviewRound> rounds = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(drive.getId());
            int minOrder = rounds.stream().mapToInt(InterviewRound::getRoundOrder).min().orElse(1);
            int maxAllowedOrder = c.getCurrentRound() != null ? c.getCurrentRound().getRoundOrder() : minOrder;

            List<Map<String, Object>> assessments = new ArrayList<>();
            List<Map<String, Object>> roundSchedules = new ArrayList<>();
            for (InterviewRound r : rounds) {
                boolean eligible = c.getStatus() != com.p99softtraining.hiresense.enums.CandidateStatus.REJECTED
                        && r.getRoundOrder() <= maxAllowedOrder;
                if (!eligible) continue;

                Map<String, Object> rMap = new LinkedHashMap<>();
                rMap.put("roundId", r.getId());
                rMap.put("name", r.getName());
                rMap.put("roundType", r.getRoundType());
                rMap.put("roundOrder", r.getRoundOrder());
                rMap.put("deliveryMode", r.getDeliveryMode());
                rMap.put("isGroupRound", r.isGroupRound());
                rMap.put("requiresInterviewer", r.isRequiresInterviewer());
                rMap.put("requiresQuestionScreen", r.isRequiresQuestionScreen());
                rMap.put("requiresCodingScreen", r.isRequiresCodingScreen());
                rMap.put("meetingLink", r.getMeetingLink());
                rMap.put("venueAddress", r.getVenueAddress());
                rMap.put("scheduledAt", r.getScheduledAt());
                rMap.put("instructions", r.getInstructions());
                boolean isAi = r.isAiConducted() || r.getRoundType() == com.p99softtraining.hiresense.enums.RoundType.AI_INTERVIEW;
                rMap.put("aiConducted", isAi);
                rMap.put("aiQuestionCount", r.getAiQuestionCount());
                rMap.put("aiDifficulty", r.getAiDifficulty());
                if (isAi) {
                    String aiStatus = aiInterviewSessionRepository
                            .findByCandidateIdAndInterviewRoundId(c.getId(), r.getId())
                            .map(s -> s.getStatus().name())
                            .orElse("NOT_STARTED");
                    rMap.put("aiInterviewStatus", aiStatus);
                }
                roundSchedules.add(rMap);

                assessmentRepository.findByInterviewRoundId(r.getId()).ifPresent(a -> {
                    Optional<AssessmentSubmission> sub = submissionRepository
                            .findByRoundAssessmentIdAndCandidateId(a.getId(), c.getId());
                    int duration = a.getDurationMinutes() != null ? a.getDurationMinutes() : 30;
                    String windowStatus = resolveWindowStatus(r, duration);
                    Map<String, Object> aMap = new LinkedHashMap<>();
                    aMap.put("roundId", r.getId());
                    aMap.put("roundName", r.getName());
                    aMap.put("roundType", r.getRoundType() != null ? r.getRoundType().name() : null);
                    aMap.put("title", a.getTitle());
                    aMap.put("durationMinutes", duration);
                    aMap.put("scheduledAt", r.getScheduledAt());
                    aMap.put("windowEndAt", r.getScheduledAt() != null ? r.getScheduledAt().plusMinutes(duration) : null);
                    aMap.put("windowStatus", windowStatus);
                    aMap.put("submitted", sub.isPresent());
                    assessments.add(aMap);
                });
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("candidateId", c.getId());
            item.put("hiringDriveId", drive.getId());
            item.put("driveTitle", drive.getTitle());
            item.put("companyName", drive.getCompany().getName());
            item.put("badgeCompany", drive.getCompany().getId());
            item.put("status", c.getStatus());
            item.put("decisionNotes", c.getDecisionNotes());
            item.put("appliedAt", c.getCreatedAt());
            item.put("assessments", assessments);
            item.put("rounds", roundSchedules);
            result.add(item);
        }
        badges.addCompanies(result);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/drives")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<PublicDriveResponse>> getOpenDrives() {
        User currentUser = securityService.getCurrentUser();
        Set<UUID> appliedDriveIds = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(currentUser.getEmail())
                .stream()
                .map(c -> c.getHiringDrive().getId())
                .collect(java.util.stream.Collectors.toSet());

        java.time.LocalDate today = java.time.LocalDate.now();
        var drives = hiringDriveRepository.findAll().stream()
                .filter(d -> d.getStatus() == HiringDriveStatus.ACTIVE
                        && d.isAcceptingApplications()
                        && (d.getEndDate() == null || !d.getEndDate().isBefore(today))
                        && d.getPublicSlug() != null)
                .toList();
        var verified = badges.companies(drives.stream().map(d -> d.getCompany().getId()).distinct().toList());
        var open = drives.stream().map(d -> PublicDriveResponse.builder()
                        .companyBadge(verified.get(d.getCompany().getId()))
                        .hiringDriveId(d.getId())
                        .title(d.getTitle())
                        .companyName(d.getCompany().getName())
                        .description(d.getDescription())
                        .jobDescription(d.getJobDescription())
                        .requiredSkills(d.getRequiredSkills())
                        .publicSlug(d.getPublicSlug())
                        .postTitle(d.getPostTitle() != null && !d.getPostTitle().isBlank() ? d.getPostTitle() : d.getTitle())
                        .postSummary(d.getPostSummary())
                        .location(d.getLocation())
                        .employmentType(d.getEmploymentType())
                        .experienceRange(d.getExperienceRange())
                        .salaryRange(d.getSalaryRange())
                        .alreadyApplied(appliedDriveIds.contains(d.getId()))
                        .build())
                .toList();
        return ResponseEntity.ok(open);
    }

    @GetMapping("/assessments/{roundId}")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getAssessmentForCandidate(@PathVariable UUID roundId) throws Exception {
        User user = securityService.getCurrentUser();
        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));

        InterviewRound round = assessment.getInterviewRound();
        Candidate candidate = resolveCandidateForDrive(user.getEmail(), round.getHiringDrive().getId());
        ensureEligibleForRound(candidate, round);

        boolean alreadySubmitted = submissionRepository.existsByRoundAssessmentIdAndCandidateId(
                assessment.getId(), candidate.getId());
        int duration = assessment.getDurationMinutes() != null ? assessment.getDurationMinutes() : 30;
        String windowStatus = resolveWindowStatus(round, duration);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("assessmentId", assessment.getId());
        resp.put("roundId", roundId);
        resp.put("roundName", round.getName());
        resp.put("roundType", round.getRoundType() != null ? round.getRoundType().name() : null);
        resp.put("title", assessment.getTitle());
        resp.put("durationMinutes", duration);
        resp.put("scheduledAt", round.getScheduledAt());
        resp.put("windowEndAt", round.getScheduledAt() != null ? round.getScheduledAt().plusMinutes(duration) : null);
        resp.put("windowStatus", windowStatus);
        resp.put("alreadySubmitted", alreadySubmitted);

        if (!"OPEN".equals(windowStatus) || alreadySubmitted) {
            resp.put("mcqs", List.of());
            resp.put("codingChallenge", null);
            resp.put("remainingSeconds", 0L);
            return ResponseEntity.ok(resp);
        }

        long remainingSeconds = duration * 60L;
        if (round.getScheduledAt() != null) {
            LocalDateTime end = round.getScheduledAt().plusMinutes(duration);
            remainingSeconds = Math.max(0L, java.time.temporal.ChronoUnit.SECONDS.between(currentLocalTime(), end));
        }

        SaveAssessmentRequest parsed = objectMapper.readValue(assessment.getQuestionsJson(), SaveAssessmentRequest.class);
        List<Map<String, Object>> sanitizedMcqs = parsed.getMcqs() == null ? List.of() :
                parsed.getMcqs().stream().map(q -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", q.getId());
                    m.put("question", q.getQuestion());
                    m.put("options", q.getOptions());
                    return m;
                }).toList();

        boolean isPureMcqRound = round.getRoundType() == com.p99softtraining.hiresense.enums.RoundType.ASSESSMENT;
        var challenges = isPureMcqRound ? List.<CodingProblems.PublicProblem>of()
                : CodingReviewService.problems(parsed).stream().map(CodingProblems::visible).toList();
        resp.put("mcqs", sanitizedMcqs);
        resp.put("codingChallenge", challenges.isEmpty() ? null : challenges.get(0));
        resp.put("codingChallenges", challenges);
        resp.put("remainingSeconds", remainingSeconds);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/assessments/{roundId}/submit")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional
    public ResponseEntity<Map<String, Object>> submitAssessment(
            @PathVariable UUID roundId,
            @RequestBody SubmitAssessmentRequest request
    ) throws Exception {
        User user = securityService.getCurrentUser();
        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));

        InterviewRound round = assessment.getInterviewRound();
        Candidate candidate = resolveCandidateForDrive(user.getEmail(), round.getHiringDrive().getId());
        ensureEligibleForRound(candidate, round);

        if (submissionRepository.existsByRoundAssessmentIdAndCandidateId(assessment.getId(), candidate.getId())) {
            throw new ResourceAlreadyExistsException("You have already submitted this assessment.");
        }

        int duration = assessment.getDurationMinutes() != null ? assessment.getDurationMinutes() : 30;
        if (round.getScheduledAt() != null) {
            LocalDateTime now = currentLocalTime();
            LocalDateTime start = round.getScheduledAt();
            LocalDateTime endWithGrace = start.plusMinutes(duration).plusSeconds(60);
            if (now.isBefore(start)) {
                throw new IllegalStateException("This assessment is not open yet. Scheduled start: " + start);
            }
            if (now.isAfter(endWithGrace)) {
                throw new IllegalStateException("The time slot for this assessment has ended.");
            }
        }

        SaveAssessmentRequest parsed = objectMapper.readValue(assessment.getQuestionsJson(), SaveAssessmentRequest.class);
        List<SaveAssessmentRequest.McqQuestion> mcqs = parsed.getMcqs() != null ? parsed.getMcqs() : List.of();
        Map<String, Integer> answers = request.getMcqAnswers() != null ? request.getMcqAnswers() : Map.of();

        int correct = 0;
        for (SaveAssessmentRequest.McqQuestion q : mcqs) {
            Integer chosen = answers.get(q.getId());
            if (chosen != null && chosen.equals(q.getCorrectOptionIndex())) {
                correct++;
            }
        }
        double mcqScore = mcqs.isEmpty() ? 0.0 : Math.round((correct * 100.0 / mcqs.size()) * 100.0) / 100.0;

        boolean mcqOnly = round.getRoundType() == com.p99softtraining.hiresense.enums.RoundType.ASSESSMENT;
        var problems = mcqOnly ? List.<SaveAssessmentRequest.CodingChallenge>of() : CodingReviewService.problems(parsed);
        var snapshot = CodingReviewService.capture(problems,mcqs,request);
        String combinedCode = snapshot.answers().stream().map(a -> "// " + a.problem().getTitle() + " (" + a.language() + ")\n"
                + CodingProblems.source(a)).collect(java.util.stream.Collectors.joining("\n\n"));

        AssessmentSubmission submission = new AssessmentSubmission();
        submission.setRoundAssessment(assessment);
        submission.setCandidate(candidate);
        submission.setAnswersJson(objectMapper.writeValueAsString(answers));
        submission.setCodeSubmission(combinedCode.isEmpty() ? null : combinedCode);
        submission.setCodingSnapshot(objectMapper.writeValueAsString(snapshot));
        submission.setCodingLanguage(request.getCodingLanguage());
        submission.setMcqScore(mcqScore);
        submission.setSubmittedAt(LocalDateTime.now());
        submissionRepository.save(submission);

        // Coding-only submissions need review before they contribute to rankings.
        if (!mcqs.isEmpty() && problems.isEmpty()) {
            // Record MCQ score into EvaluationResult for this round
            EvaluationResult evalResult = evaluationResultRepository
                    .findByCandidateIdAndHiringDriveIdAndInterviewRoundId(
                            candidate.getId(), round.getHiringDrive().getId(), round.getId())
                    .orElseGet(() -> {
                        EvaluationResult r = new EvaluationResult();
                        r.setCandidate(candidate);
                        r.setHiringDrive(round.getHiringDrive());
                        r.setInterviewRound(round);
                        return r;
                    });
            boolean passedCutoff = round.getCutoffScore() == null || mcqScore >= round.getCutoffScore();
            evalResult.setTotalScore(mcqScore);
            evalResult.setShortlisted(passedCutoff);
            evaluationResultRepository.save(evalResult);
        }

        // Advance candidate status to INTERVIEW_COMPLETED and ensure currentRound is set
        if (candidate.getStatus() != com.p99softtraining.hiresense.enums.CandidateStatus.SELECTED
                && candidate.getStatus() != com.p99softtraining.hiresense.enums.CandidateStatus.REJECTED) {
            candidate.setStatus(com.p99softtraining.hiresense.enums.CandidateStatus.INTERVIEW_COMPLETED);
            if (candidate.getCurrentRound() == null
                    || candidate.getCurrentRound().getRoundOrder() < round.getRoundOrder()) {
                candidate.setCurrentRound(round);
            }
            candidateRepository.save(candidate);
        }

        return ResponseEntity.ok(Map.of(
                "submitted", true,
                "message", "Assessment submitted successfully. Results will be reviewed by the hiring team."
        ));
    }

    @PostMapping("/assessments/{roundId}/run")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> runCandidateCode(
            @PathVariable UUID roundId,
            @RequestBody Map<String, String> payload
    ) throws Exception {
        User user = securityService.getCurrentUser();
        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        InterviewRound round = assessment.getInterviewRound();
        Candidate candidate = resolveCandidateForDrive(user.getEmail(), round.getHiringDrive().getId());
        ensureEligibleForRound(candidate, round);

        if (!"OPEN".equals(resolveWindowStatus(round,assessment.getDurationMinutes()))
                || submissionRepository.existsByRoundAssessmentIdAndCandidateId(assessment.getId(),candidate.getId()))
            throw new IllegalStateException("This test is no longer open for practice.");
        var parsed = objectMapper.readValue(assessment.getQuestionsJson(),SaveAssessmentRequest.class);
        var p = CodingReviewService.problems(parsed).stream()
                .filter(q -> Objects.equals(q.getId(),payload.get("problemId")))
                .findFirst().orElseThrow(() -> new IllegalArgumentException("Choose a coding question."));
        String language = CodingProblems.language(payload.get("language"));
        String body = payload.getOrDefault("code","");
        if (body.isBlank() || body.length() > 32000) throw new IllegalArgumentException("Enter a solution up to 32,000 characters.");
        String source = CodingProblems.source(new CodingProblems.Answer(p,language,body));
        if ("examples".equals(payload.get("mode"))) {
            var results = new ArrayList<Map<String,Object>>();
            for (var t : CodingProblems.visible(p).examples()) {
                var res = new LinkedHashMap<>(codeRunnerService.run(language,source,t.input()));
                res.put("passed",Boolean.TRUE.equals(res.get("success")) && t.expected().strip().equals(res.get("output").toString().strip()));
                results.add(res);
                if (Boolean.TRUE.equals(res.get("unavailable"))) break;
            }
            return ResponseEntity.ok(Map.of("examples",results));
        }
        return ResponseEntity.ok(codeRunnerService.run(language,source,payload.getOrDefault("stdin","")));
    }

    private String resolveWindowStatus(InterviewRound round, int durationMinutes) {
        if (round.getScheduledAt() == null) {
            return "OPEN";
        }
        LocalDateTime now = currentLocalTime();
        LocalDateTime start = round.getScheduledAt();
        LocalDateTime end = start.plusMinutes(durationMinutes);
        if (now.isBefore(start)) {
            return "UPCOMING";
        }
        if (now.isAfter(end)) {
            return "CLOSED";
        }
        return "OPEN";
    }

    private Candidate resolveCandidateForDrive(String email, UUID driveId) {
        return candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(email).stream()
                .filter(c -> c.getHiringDrive().getId().equals(driveId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "You have not applied to this hiring drive with email " + email));
    }

    private void ensureEligibleForRound(Candidate candidate, InterviewRound round) {
        if (candidate.getStatus() == com.p99softtraining.hiresense.enums.CandidateStatus.REJECTED) {
            throw new IllegalStateException("Your application was not shortlisted for further rounds.");
        }
        List<InterviewRound> rounds = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(
                round.getHiringDrive().getId());
        int minOrder = rounds.stream().mapToInt(InterviewRound::getRoundOrder).min().orElse(1);
        int maxAllowedOrder = candidate.getCurrentRound() != null
                ? candidate.getCurrentRound().getRoundOrder()
                : minOrder;
        if (round.getRoundOrder() > maxAllowedOrder) {
            throw new IllegalStateException("This round is locked until you are shortlisted from the previous round.");
        }
    }
}
