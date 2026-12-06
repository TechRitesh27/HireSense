package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final ObjectMapper objectMapper = new ObjectMapper();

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

        profile.setPhone(request.getPhone());
        profile.setExperienceType(request.getExperienceType() != null ? request.getExperienceType() : "FRESHER");
        profile.setExperienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0.0);
        profile.setCurrentCompany(request.getCurrentCompany());
        profile.setCurrentRole(request.getCurrentRole());
        profile.setCollegeName(request.getCollegeName());
        profile.setDegree(request.getDegree());
        profile.setBranch(request.getBranch());
        profile.setGraduationYear(request.getGraduationYear());
        if (request.getEducations() != null) {
            try {
                profile.setEducationJson(objectMapper.writeValueAsString(request.getEducations()));
                if (!request.getEducations().isEmpty()) {
                    EducationEntry first = request.getEducations().get(0);
                    profile.setCollegeName(first.getCollegeName());
                    profile.setDegree(first.getDegree());
                    profile.setBranch(first.getBranch());
                    profile.setGraduationYear(first.getGraduationYear());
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
        if (drive.getStatus() != HiringDriveStatus.ACTIVE) {
            throw new IllegalStateException("This hiring drive is not currently accepting applications.");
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
        Candidate saved = candidateRepository.save(candidate);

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
        candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail()).stream()
                .findFirst()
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
        return m;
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
            List<InterviewRound> rounds = roundRepository.findByHiringDriveIdOrderByCreatedAtAsc(drive.getId());

            List<Map<String, Object>> assessments = new ArrayList<>();
            List<Map<String, Object>> roundSchedules = new ArrayList<>();
            for (InterviewRound r : rounds) {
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
                roundSchedules.add(rMap);

                assessmentRepository.findByInterviewRoundId(r.getId()).ifPresent(a -> {
                    Optional<AssessmentSubmission> sub = submissionRepository
                            .findByRoundAssessmentIdAndCandidateId(a.getId(), c.getId());
                    Map<String, Object> aMap = new LinkedHashMap<>();
                    aMap.put("roundId", r.getId());
                    aMap.put("roundName", r.getName());
                    aMap.put("title", a.getTitle());
                    aMap.put("durationMinutes", a.getDurationMinutes());
                    aMap.put("submitted", sub.isPresent());
                    aMap.put("mcqScore", sub.map(AssessmentSubmission::getMcqScore).orElse(null));
                    assessments.add(aMap);
                });
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("candidateId", c.getId());
            item.put("hiringDriveId", drive.getId());
            item.put("driveTitle", drive.getTitle());
            item.put("companyName", drive.getCompany().getName());
            item.put("status", c.getStatus());
            item.put("decisionNotes", c.getDecisionNotes());
            item.put("appliedAt", c.getCreatedAt());
            item.put("assessments", assessments);
            item.put("rounds", roundSchedules);
            result.add(item);
        }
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

        List<PublicDriveResponse> open = hiringDriveRepository.findAll().stream()
                .filter(d -> d.getStatus() == HiringDriveStatus.ACTIVE && d.getPublicSlug() != null)
                .map(d -> PublicDriveResponse.builder()
                        .hiringDriveId(d.getId())
                        .title(d.getTitle())
                        .companyName(d.getCompany().getName())
                        .description(d.getDescription())
                        .jobDescription(d.getJobDescription())
                        .requiredSkills(d.getRequiredSkills())
                        .publicSlug(d.getPublicSlug())
                        .postTitle(d.getPostTitle() != null && !d.getPostTitle().isBlank() ? d.getPostTitle() : d.getTitle())
                        .postSummary(d.getPostSummary())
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

        Candidate candidate = resolveCandidateForDrive(user.getEmail(), assessment.getInterviewRound().getHiringDrive().getId());

        SaveAssessmentRequest parsed = objectMapper.readValue(assessment.getQuestionsJson(), SaveAssessmentRequest.class);
        List<Map<String, Object>> sanitizedMcqs = parsed.getMcqs() == null ? List.of() :
                parsed.getMcqs().stream().map(q -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", q.getId());
                    m.put("question", q.getQuestion());
                    m.put("options", q.getOptions());
                    return m;
                }).toList();

        boolean alreadySubmitted = submissionRepository.existsByRoundAssessmentIdAndCandidateId(
                assessment.getId(), candidate.getId());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("assessmentId", assessment.getId());
        resp.put("roundId", roundId);
        resp.put("roundName", assessment.getInterviewRound().getName());
        resp.put("title", assessment.getTitle());
        resp.put("durationMinutes", assessment.getDurationMinutes());
        resp.put("mcqs", sanitizedMcqs);
        resp.put("codingChallenge", parsed.getCodingChallenge());
        resp.put("alreadySubmitted", alreadySubmitted);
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

        if (submissionRepository.existsByRoundAssessmentIdAndCandidateId(assessment.getId(), candidate.getId())) {
            throw new ResourceAlreadyExistsException("You have already submitted this assessment.");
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

        AssessmentSubmission submission = new AssessmentSubmission();
        submission.setRoundAssessment(assessment);
        submission.setCandidate(candidate);
        submission.setAnswersJson(objectMapper.writeValueAsString(answers));
        submission.setCodeSubmission(request.getCodeSubmission());
        submission.setCodingLanguage(request.getCodingLanguage());
        submission.setMcqScore(mcqScore);
        submission.setSubmittedAt(LocalDateTime.now());
        submissionRepository.save(submission);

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
        evalResult.setTotalScore(mcqScore);
        evaluationResultRepository.save(evalResult);

        return ResponseEntity.ok(Map.of(
                "mcqScore", mcqScore,
                "correctCount", correct,
                "totalMcqs", mcqs.size(),
                "message", "Assessment submitted successfully."
        ));
    }

    private Candidate resolveCandidateForDrive(String email, UUID driveId) {
        return candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(email).stream()
                .filter(c -> c.getHiringDrive().getId().equals(driveId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "You have not applied to this hiring drive with email " + email));
    }
}
