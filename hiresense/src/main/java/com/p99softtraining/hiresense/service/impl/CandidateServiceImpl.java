package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.UpdateCandidateDecisionRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.ExcelUploadResponse;
import com.p99softtraining.hiresense.dto.response.RowErrorResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateAccountProfile;
import com.p99softtraining.hiresense.entity.CandidateProfile;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.entity.InterviewSession;
import com.p99softtraining.hiresense.entity.SessionQuestionEval;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.enums.Verdict;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.parser.CandidateFileParser;
import com.p99softtraining.hiresense.parser.ParsedCandidateData;
import com.p99softtraining.hiresense.parser.ParsedRow;
import com.p99softtraining.hiresense.repository.CandidateAccountProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import com.p99softtraining.hiresense.repository.InterviewSessionRepository;
import com.p99softtraining.hiresense.repository.SessionQuestionEvalRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.service.CandidateService;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.GlobalReputationService;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import com.p99softtraining.hiresense.service.SecurityService;
import com.p99softtraining.hiresense.service.SpreadsheetDownloader;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CandidateServiceImpl implements CandidateService {

    private final CandidateRepository candidateRepository;
    private final CandidateProfileRepository profileRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final InterviewRoundRepository roundRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final InterviewSessionRepository sessionRepository;
    private final SessionQuestionEvalRepository sessionQuestionEvalRepository;
    private final UserRepository userRepository;
    private final CandidateAccountProfileRepository accountProfileRepository;
    private final GlobalReputationService globalReputationService;
    private final SecurityService securityService;
    private final EmailQueueService emailQueueService;
    private final ResumeIntelligenceService resumeIntelligenceService;
    private final CandidateMapper candidateMapper;
    private final List<CandidateFileParser> fileParsers;
    private final List<SpreadsheetDownloader> spreadsheetDownloaders;

    private final com.p99softtraining.hiresense.service.BadgeService badges;

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public CandidateResponse createCandidate(
            UUID hiringDriveId,
            CreateCandidateRequest request
    ) {

        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);

        if (candidateRepository.existsByHiringDriveIdAndEmail(
                hiringDrive.getId(),
                request.getEmail()
        )) {
            throw new ResourceAlreadyExistsException("Candidate email already exists in this hiring drive");
        }

        Candidate candidate = candidateMapper.toEntity(request, hiringDrive);
        Candidate saved = candidateRepository.save(candidate);
        if (saved.getResumeUrl() != null && !saved.getResumeUrl().isBlank()) {
            resumeIntelligenceService.parseResumeAsync(saved.getId());
        }

        return candidateMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CandidateResponse updateCandidate(UUID hiringDriveId, UUID candidateId, CreateCandidateRequest request) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!candidate.getHiringDrive().getId().equals(hiringDrive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        String oldResumeUrl = candidate.getResumeUrl();
        // Primary candidate details (fullName, email, phone) are locked once in a drive
        // so admins cannot alter candidate identity; only supplementary/resume fields can be updated.
        candidate.setCollegeName(request.getCollegeName());
        candidate.setDegree(request.getDegree());
        candidate.setBranch(request.getBranch());
        candidate.setGraduationYear(request.getGraduationYear());
        if (request.getExperienceType() != null && !request.getExperienceType().isBlank()) {
            candidate.setExperienceType(request.getExperienceType());
        }
        if (request.getExperienceYears() != null) {
            candidate.setExperienceYears(request.getExperienceYears());
        }
        candidate.setCurrentCompany(request.getCurrentCompany());
        candidate.setCurrentRole(request.getCurrentRole());
        candidate.setResumeUrl(request.getResumeUrl() != null ? request.getResumeUrl().trim() : "");

        Candidate saved = candidateRepository.save(candidate);
        boolean resumeChanged = saved.getResumeUrl() != null && !saved.getResumeUrl().isBlank()
                && !saved.getResumeUrl().equals(oldResumeUrl);
        if (resumeChanged) {
            profileRepository.findByCandidateId(saved.getId()).ifPresent(p -> {
                profileRepository.delete(p);
                profileRepository.flush();
            });
            UUID savedId = saved.getId();
            org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                    new org.springframework.transaction.support.TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            resumeIntelligenceService.parseResumeAsync(savedId);
                        }
                    }
            );
        }
        return candidateMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public void deleteCandidate(UUID hiringDriveId, UUID candidateId) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!candidate.getHiringDrive().getId().equals(hiringDrive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        // Soft delete: archive/reject the candidate instead of permanently deleting records
        candidate.setStatus(CandidateStatus.REJECTED);
        if (candidate.getEliminatedRoundName() == null || candidate.getEliminatedRoundName().isBlank()) {
            candidate.setEliminatedRoundName("Removed by Admin");
        }
        candidate.setDecisionNotes("Candidate archived/removed from active drive by admin.");
        candidateRepository.save(candidate);
    }

    @Override
    @Transactional
    public Map<String, Integer> recalculateAtsScores(UUID hiringDriveId, UUID candidateId) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        List<UUID> toParse = new ArrayList<>();
        if (candidateId != null) {
            Candidate c = candidateRepository.findById(candidateId)
                    .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
            if (!c.getHiringDrive().getId().equals(hiringDrive.getId())) {
                throw new ResourceNotFoundException("Candidate not found");
            }
            if (c.getResumeUrl() != null && !c.getResumeUrl().isBlank()) {
                profileRepository.findByCandidateId(c.getId()).ifPresent(p -> {
                    profileRepository.delete(p);
                    profileRepository.flush();
                });
                toParse.add(c.getId());
            }
        } else {
            List<Candidate> all = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDrive.getId());
            for (Candidate c : all) {
                if (c.getResumeUrl() != null && !c.getResumeUrl().isBlank()) {
                    profileRepository.findByCandidateId(c.getId()).ifPresent(p -> {
                        profileRepository.delete(p);
                        profileRepository.flush();
                    });
                    toParse.add(c.getId());
                }
            }
        }
        if (!toParse.isEmpty()) {
            org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                    new org.springframework.transaction.support.TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            for (UUID id : toParse) {
                                resumeIntelligenceService.parseResumeAsync(id);
                            }
                        }
                    }
            );
        }
        return Map.of("queuedCount", toParse.size());
    }

    @Override
    public List<CandidateResponse> getCandidatesForHiringDrive(UUID hiringDriveId) {

        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);

        return candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDrive.getId())
                .stream()
                .map(c -> {
                    CandidateResponse base = candidateMapper.toResponse(c);
                    var profileOpt = profileRepository.findByCandidateId(c.getId());
                    Integer matchScore = profileOpt.map(CandidateProfile::getJdMatchScore).orElse(null);
                    String profileStatus = profileOpt.map(p -> p.getStatus() != null ? p.getStatus().name() : null).orElse(null);

                    EvaluationResult latestEval = evaluationResultRepository
                            .findAllByCandidateIdAndHiringDriveId(c.getId(), hiringDrive.getId())
                            .stream()
                            .filter(er -> er.getTotalScore() != null && er.getInterviewRound() != null)
                            .max(java.util.Comparator.comparingInt(er -> er.getInterviewRound().getRoundOrder()))
                            .orElse(null);

                    return CandidateResponse.builder()
                            .id(base.getId())
                            .hiringDriveId(base.getHiringDriveId())
                            .hiringDriveTitle(base.getHiringDriveTitle())
                            .fullName(base.getFullName())
                            .email(base.getEmail())
                            .phone(base.getPhone())
                            .collegeName(base.getCollegeName())
                            .degree(base.getDegree())
                            .branch(base.getBranch())
                            .graduationYear(base.getGraduationYear())
                            .experienceType(base.getExperienceType())
                            .experienceYears(base.getExperienceYears())
                            .currentCompany(base.getCurrentCompany())
                            .currentRole(base.getCurrentRole())
                            .educations(base.getEducations())
                            .experiences(base.getExperiences())
                            .resumeUrl(base.getResumeUrl())
                            .status(base.getStatus())
                            .decisionNotes(base.getDecisionNotes())
                            .jdMatchScore(matchScore)
                            .resumeProfileStatus(profileStatus)
                            .currentRoundId(base.getCurrentRoundId())
                            .currentRoundName(base.getCurrentRoundName())
                            .eliminatedRoundId(base.getEliminatedRoundId())
                            .eliminatedRoundName(base.getEliminatedRoundName())
                            .latestRoundScore(latestEval != null ? latestEval.getTotalScore() : null)
                            .latestRoundName(latestEval != null ? latestEval.getInterviewRound().getName() : null)
                            .build();
                })
                .toList();
    }

    @Override
    @Transactional
    public CandidateResponse updateCandidateDecision(
            UUID hiringDriveId,
            UUID candidateId,
            UpdateCandidateDecisionRequest request
    ) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));

        if (!candidate.getHiringDrive().getId().equals(hiringDrive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        CandidateStatus targetStatus = request.getStatus();
        if (targetStatus != CandidateStatus.SELECTED
                && targetStatus != CandidateStatus.REJECTED
                && targetStatus != CandidateStatus.INTERVIEW_COMPLETED) {
            throw new IllegalArgumentException(
                    "Decision status must be SELECTED, REJECTED, or INTERVIEW_COMPLETED");
        }

        candidate.setStatus(targetStatus);
        candidate.setDecisionNotes(request.getDecisionNotes());
        if (targetStatus != CandidateStatus.REJECTED) {
            candidate.setEliminatedRoundId(null);
            candidate.setEliminatedRoundName(null);
        }
        Candidate saved = candidateRepository.save(candidate);

        if (request.isSendEmail() && (targetStatus == CandidateStatus.SELECTED || targetStatus == CandidateStatus.REJECTED)) {
            emailQueueService.enqueueCandidateDecisionEmail(saved, targetStatus, request.getDecisionNotes());
        }

        return candidateMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CandidateResponse reopenCandidate(
            UUID hiringDriveId,
            UUID candidateId,
            CandidateStatus targetStatus,
            String notes
    ) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));

        if (!candidate.getHiringDrive().getId().equals(hiringDrive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        if (candidate.getStatus() != CandidateStatus.REJECTED) {
            throw new IllegalStateException("Only rejected candidates can be reopened.");
        }

        CandidateStatus resolvedTarget = targetStatus != null ? targetStatus : CandidateStatus.IMPORTED;
        if (resolvedTarget != CandidateStatus.IMPORTED
                && resolvedTarget != CandidateStatus.ASSIGNED
                && resolvedTarget != CandidateStatus.INTERVIEW_COMPLETED) {
            throw new IllegalArgumentException(
                    "Reopen target status must be IMPORTED, ASSIGNED, or INTERVIEW_COMPLETED");
        }

        candidate.setStatus(resolvedTarget);
        candidate.setEliminatedRoundId(null);
        candidate.setEliminatedRoundName(null);
        if (resolvedTarget == CandidateStatus.IMPORTED) {
            candidate.setCurrentRound(null);
        }
        if (notes != null && !notes.isBlank()) {
            candidate.setDecisionNotes(notes.trim());
        }
        Candidate saved = candidateRepository.save(candidate);
        return candidateMapper.toResponse(saved);
    }

    private HiringDrive getCompanyHiringDrive(UUID hiringDriveId) {

        Company company = securityService.getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        return hiringDrive;
    }

    @Override
    public ExcelUploadResponse uploadCandidatesFromExcel(
            UUID hiringDriveId,
            MultipartFile file
    ) {

        CandidateFileParser parser = fileParsers.stream()
                .filter(p -> p.supports(file.getContentType(), file.getOriginalFilename()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported file type. Please upload an Excel file."));

        ParsedCandidateData parsedData;
        try {
            parsedData = parser.parse(file);
        } catch (Exception e) {
            throw new RuntimeException("Failed to process Excel file", e);
        }

        return processParsedData(hiringDriveId, parsedData);
    }

    @Override
    public ExcelUploadResponse importCandidatesFromUrl(
            UUID hiringDriveId,
            String url
    ) {

        SpreadsheetDownloader downloader = spreadsheetDownloaders.stream()
                .filter(d -> d.supports(url))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported URL format. Please provide a valid HTTP/HTTPS spreadsheet link."));

        CandidateFileParser parser = fileParsers.stream()
                .filter(p -> p.supports("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", url))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("No suitable spreadsheet parser found for this import."));

        ParsedCandidateData parsedData;
        try (java.io.InputStream inputStream = downloader.download(url)) {
            parsedData = parser.parse(inputStream);
        } catch (Exception e) {
            throw new RuntimeException("Failed to download or parse spreadsheet from URL: " + e.getMessage(), e);
        }

        return processParsedData(hiringDriveId, parsedData);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getCandidateHistory(UUID hiringDriveId, UUID candidateId) {
        HiringDrive drive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!candidate.getHiringDrive().getId().equals(drive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        Integer atsScore = profileRepository.findByCandidateId(candidateId)
                .map(CandidateProfile::getJdMatchScore)
                .orElse(null);

        List<InterviewRound> rounds = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(hiringDriveId);
        Map<UUID, EvaluationResult> evalByRound = new LinkedHashMap<>();
        for (EvaluationResult er : evaluationResultRepository.findAllByCandidateIdAndHiringDriveId(candidateId, hiringDriveId)) {
            if (er.getInterviewRound() != null) {
                evalByRound.put(er.getInterviewRound().getId(), er);
            }
        }

        List<Map<String, Object>> roundHistory = new ArrayList<>();
        for (InterviewRound r : rounds) {
            EvaluationResult er = evalByRound.get(r.getId());
            String outcome;
            if (candidate.getEliminatedRoundId() != null && candidate.getEliminatedRoundId().equals(r.getId())) {
                outcome = "FAILED";
            } else if (er != null && er.isShortlisted()) {
                outcome = "PASSED";
            } else if (er != null && er.getTotalScore() != null) {
                outcome = (r.getCutoffScore() != null && er.getTotalScore() >= r.getCutoffScore()) ? "SCORED" : "BELOW_CUTOFF";
            } else {
                outcome = "PENDING";
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("roundId", r.getId());
            row.put("roundOrder", r.getRoundOrder());
            row.put("roundName", r.getName());
            row.put("roundType", r.getRoundType().name());
            row.put("deliveryMode", r.getDeliveryMode() != null ? r.getDeliveryMode().name() : "ONLINE");
            row.put("cutoffScore", r.getCutoffScore());
            row.put("score", er != null ? er.getTotalScore() : null);
            row.put("shortlisted", er != null && er.isShortlisted());
            row.put("outcome", outcome);
            roundHistory.add(row);
        }

        CandidateResponse mapped = candidateMapper.toResponse(candidate);

        // Compute skill-wise evaluation breakdown from completed interview sessions
        Map<String, int[]> skillCounts = new LinkedHashMap<>();
        List<InterviewSession> completedSessions = sessionRepository
                .findByCandidateIdAndInterviewRound_HiringDriveId(candidateId, hiringDriveId)
                .stream()
                .filter(s -> s.getStatus() == SessionStatus.COMPLETED)
                .toList();
        for (InterviewSession session : completedSessions) {
            for (SessionQuestionEval ev : sessionQuestionEvalRepository.findByInterviewSessionId(session.getId())) {
                if (ev.getVerdict() == null) continue;
                String rawSkill = ev.getInterviewQuestion().getSkill();
                String skillName = (rawSkill == null || rawSkill.isBlank()) ? "General" : rawSkill.trim();
                int[] counts = skillCounts.computeIfAbsent(skillName, k -> new int[3]);
                if (ev.getVerdict() == Verdict.GOOD) counts[0]++;
                else if (ev.getVerdict() == Verdict.AVERAGE) counts[1]++;
                else if (ev.getVerdict() == Verdict.POOR) counts[2]++;
            }
        }
        List<Map<String, Object>> skillBreakdown = skillCounts.entrySet().stream().map(e -> {
            int g = e.getValue()[0], a = e.getValue()[1], p = e.getValue()[2];
            int total = g + a + p;
            int scorePct = total > 0 ? (int) Math.round(((g * 1.0 + a * 0.5) / total) * 100.0) : 0;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("skill", e.getKey());
            item.put("goodCount", g);
            item.put("averageCount", a);
            item.put("poorCount", p);
            item.put("totalEvaluated", total);
            item.put("scorePct", scorePct);
            return item;
        }).toList();

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("candidateId", candidate.getId());
        resp.put("fullName", candidate.getFullName());
        resp.put("email", candidate.getEmail());
        resp.put("phone", candidate.getPhone());
        resp.put("collegeName", candidate.getCollegeName());
        resp.put("degree", candidate.getDegree());
        resp.put("branch", candidate.getBranch());
        resp.put("graduationYear", candidate.getGraduationYear());
        resp.put("resumeUrl", candidate.getResumeUrl());
        resp.put("status", candidate.getStatus().name());
        resp.put("experienceType", mapped.getExperienceType());
        resp.put("experienceYears", mapped.getExperienceYears());
        resp.put("currentCompany", mapped.getCurrentCompany());
        resp.put("currentRole", mapped.getCurrentRole());
        resp.put("experiences", mapped.getExperiences() != null ? mapped.getExperiences() : List.of());
        resp.put("educations", mapped.getEducations() != null ? mapped.getEducations() : List.of());
        resp.put("career", candidate.getCareer());
        resp.put("identityBadge", badges.sharedIdentity(candidateId, securityService.getCurrentUserCompany().getId()));
        resp.put("requiredSkills",drive.getRequiredSkills());
        resp.put("atsScore", atsScore);
        resp.put("currentRoundName", candidate.getCurrentRound() != null ? candidate.getCurrentRound().getName() : null);
        resp.put("eliminatedRoundName", candidate.getEliminatedRoundName());
        resp.put("decisionNotes", candidate.getDecisionNotes());
        resp.put("rounds", roundHistory);
        resp.put("skillBreakdown", skillBreakdown);
        resp.put("crossDriveShowcase", buildCrossDriveShowcaseIfOptedIn(candidate.getEmail()));
        resp.put("globalReputation", globalReputationService.getPublicReputationByEmail(candidate.getEmail()));
        return resp;
    }

    private Map<String, Object> buildCrossDriveShowcaseIfOptedIn(String email) {
        if (email == null || email.isBlank()) return null;
        boolean optedIn = userRepository.findByEmail(email.trim())
                .flatMap(u -> accountProfileRepository.findByUserId(u.getId()))
                .map(CandidateAccountProfile::isShareTrackRecord)
                .orElse(false);
        if (!optedIn) return null;

        List<Candidate> apps = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(email.trim());
        List<Map<String, Object>> highlights = new ArrayList<>();
        double totalScoreSum = 0.0;
        double bestScore = 0.0;
        int scoredCount = 0;

        for (Candidate app : apps) {
            List<EvaluationResult> evals = evaluationResultRepository
                    .findAllByCandidateIdAndHiringDriveId(app.getId(), app.getHiringDrive().getId());
            for (EvaluationResult er : evals) {
                if (er.getTotalScore() == null) continue;
                double s = er.getTotalScore();
                totalScoreSum += s;
                bestScore = Math.max(bestScore, s);
                scoredCount++;
                if (highlights.size() < 8) {
                    Map<String, Object> h = new LinkedHashMap<>();
                    h.put("driveTitle", app.getHiringDrive().getTitle());
                    h.put("roundName", er.getInterviewRound() != null ? er.getInterviewRound().getName() : "Round");
                    h.put("roundType", er.getInterviewRound() != null ? er.getInterviewRound().getRoundType().name() : "");
                    h.put("score", Math.round(s * 10.0) / 10.0);
                    highlights.add(h);
                }
            }
        }

        Map<String, Object> showcase = new LinkedHashMap<>();
        showcase.put("drivesParticipated", apps.size());
        showcase.put("roundsEvaluated", scoredCount);
        showcase.put("averageScore", scoredCount > 0 ? Math.round((totalScoreSum / scoredCount) * 10.0) / 10.0 : 0.0);
        showcase.put("bestScore", Math.round(bestScore * 10.0) / 10.0);
        showcase.put("highlights", highlights);
        return showcase;
    }

    @Override
    @Transactional
    public Map<String, Integer> bulkAtsFilter(
            UUID hiringDriveId,
            Integer minAtsScore,
            Integer topN,
            UUID targetRoundId,
            boolean rejectBelow,
            boolean sendEmail
    ) {
        HiringDrive drive = getCompanyHiringDrive(hiringDriveId);
        if (targetRoundId == null) throw new IllegalArgumentException("Choose the round to move candidates to.");
        if (minAtsScore != null && (minAtsScore < 0 || minAtsScore > 100))
            throw new IllegalArgumentException("Enter a minimum match between 0 and 100.");
        if (rejectBelow && (minAtsScore == null || minAtsScore < 1))
            throw new IllegalArgumentException("Set a minimum match before rejecting anyone.");
        if (topN != null && topN < 1) throw new IllegalArgumentException("Enter a positive shortlist size.");
        var targetRound = roundRepository.findById(targetRoundId)
                .filter(r -> !r.isDeleted() && r.getHiringDrive().getId().equals(hiringDriveId))
                .orElseThrow(() -> new ResourceNotFoundException("Choose a round from this drive."));

        // One joined query excludes unscored or already active applications. A limit never
        // separates tied scores or changes the outcome for those below the shortlist.
        List<Candidate> passed = new ArrayList<>();
        List<Candidate> failed = new ArrayList<>();
        Integer boundary = null;
        for (var row : candidateRepository.lockForScreening(hiringDriveId)) {
            var candidate = (Candidate) row[0];
            int score = (Integer) row[1];
            if (minAtsScore != null && score < minAtsScore) {
                if (rejectBelow) failed.add(candidate);
            } else if (boundary == null || score == boundary) {
                passed.add(candidate);
                if (topN != null && passed.size() == topN) boundary = score;
            }
        }

        int advanced = 0;
        for (Candidate c : passed) {
            c.setCurrentRound(targetRound);
            advanced++;
            if (sendEmail && c.getEmail() != null && !c.getEmail().isBlank()) {
                emailQueueService.enqueueHiringEmail(
                        c.getId(), c.getEmail(), c.getFullName(),
                        "Shortlisted for " + targetRound.getName() + " — " + drive.getTitle(),
                        "Hi " + c.getFullName() + ",\n\nAfter reviewing your application for " + drive.getTitle() +
                                " at " + drive.getCompany().getName() + ", you have been shortlisted for " + targetRound.getName() +
                                ".\n\nBest regards,\n" + drive.getCompany().getName() + " Hiring Team"
                );
            }
        }

        int rejected = 0;
        if (rejectBelow) {
            for (Candidate c : failed) {
                c.setStatus(CandidateStatus.REJECTED);
                c.setEliminatedRoundName("Resume review");
                c.setDecisionNotes("Your resume match score was below the minimum for this role.");
                candidateRepository.save(c);
                rejected++;
                if (sendEmail && c.getEmail() != null && !c.getEmail().isBlank()) {
                    emailQueueService.enqueueHiringEmail(
                            c.getId(), c.getEmail(), c.getFullName(),
                            "Application Update — " + drive.getTitle(),
                            "Hi " + c.getFullName() + ",\n\nThank you for applying to " + drive.getTitle() +
                                    " at " + drive.getCompany().getName() + ". At this time we are moving forward with other candidates.\n\nBest regards,\n" +
                                    drive.getCompany().getName() + " Hiring Team"
                    );
                }
            }
        }

        return Map.of("advancedCount", advanced, "rejectedCount", rejected);
    }

    private ExcelUploadResponse processParsedData(UUID hiringDriveId, ParsedCandidateData parsedData) {
        if (!parsedData.getMissingColumns().isEmpty()) {
            return ExcelUploadResponse.builder()
                    .totalRows(0)
                    .successCount(0)
                    .failedCount(0)
                    .missingColumns(parsedData.getMissingColumns())
                    .errors(List.of())
                    .build();
        }

        int successCount = 0;
        int failedCount = 0;
        List<RowErrorResponse> errors = new ArrayList<>();

        for (ParsedRow row : parsedData.getRows()) {
            if (row.getErrorMessage() != null) {
                failedCount++;
                errors.add(new RowErrorResponse(row.getRowNumber(), row.getErrorMessage()));
                continue;
            }

            try {
                createCandidate(hiringDriveId, row.getRequest());
                successCount++;
            } catch (Exception e) {
                failedCount++;
                errors.add(new RowErrorResponse(row.getRowNumber(), e.getMessage()));
            }
        }

        return ExcelUploadResponse.builder()
                .totalRows(parsedData.getTotalRows())
                .successCount(successCount)
                .failedCount(failedCount)
                .missingColumns(parsedData.getMissingColumns())
                .errors(errors)
                .build();
    }
}
