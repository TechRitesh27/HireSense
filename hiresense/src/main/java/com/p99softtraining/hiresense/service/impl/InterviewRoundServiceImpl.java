package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.repository.AiInterviewSessionRepository;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.dto.request.AutoShortlistRequest;
import com.p99softtraining.hiresense.dto.request.BulkRoundScoreRequest;
import com.p99softtraining.hiresense.dto.request.CreateInterviewRoundRequest;
import com.p99softtraining.hiresense.dto.request.ShortlistCandidatesRequest;
import com.p99softtraining.hiresense.dto.response.InterviewRoundResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.DeliveryMode;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.enums.RoundType;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.InterviewRoundService;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InterviewRoundServiceImpl implements InterviewRoundService {

    private final InterviewRoundRepository roundRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final EmailQueueService emailQueueService;
    private final SecurityService securityService;
    private final AiInterviewSessionRepository aiSessionRepository;

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.ROUNDS, key = "#hiringDriveId")
    public InterviewRoundResponse createRound(UUID hiringDriveId, CreateInterviewRoundRequest request) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive hiringDrive = resolveCompanyHiringDrive(hiringDriveId, company.getId());

        if (hiringDrive.getStatus() != HiringDriveStatus.ACTIVE) {
            throw new IllegalStateException(
                    "Rounds can only be created for ACTIVE hiring drives. Current status: " + hiringDrive.getStatus());
        }

        if (roundRepository.existsByHiringDriveIdAndName(hiringDriveId, request.getName())) {
            throw new ResourceAlreadyExistsException(
                    "A round with name '" + request.getName() + "' already exists in this hiring drive");
        }

        DeliveryMode deliveryMode = request.getDeliveryMode() != null
                ? request.getDeliveryMode()
                : DeliveryMode.ONLINE;
        String venue = request.getVenueAddress() != null ? request.getVenueAddress().trim() : null;
        if (deliveryMode == DeliveryMode.OFFLINE && (venue == null || venue.isBlank())) {
            throw new IllegalArgumentException("Venue address is required for OFFLINE rounds.");
        }

        RoundType type = request.getRoundType();
        boolean isAi = type == RoundType.AI_INTERVIEW || Boolean.TRUE.equals(request.getAiConducted());
        boolean defaultInterviewer = !isAi && (type == RoundType.TECHNICAL || type == RoundType.HR || type == RoundType.GD);
        boolean defaultQuestion = type == RoundType.ASSESSMENT || type == RoundType.TECHNICAL;
        boolean defaultCoding = type == RoundType.CODING;
        boolean defaultGroup = type == RoundType.GD;

        InterviewRound round = new InterviewRound();
        round.setHiringDrive(hiringDrive);
        round.setName(request.getName().trim());
        round.setRoundType(type);
        round.setRoundOrder(request.getRoundOrder() != null ? request.getRoundOrder() : 1);
        round.setCutoffScore(request.getCutoffScore() != null ? request.getCutoffScore() : 0.0);
        round.setDeliveryMode(deliveryMode);
        round.setRequiresInterviewer(!isAi && (request.getRequiresInterviewer() != null ? request.getRequiresInterviewer() : defaultInterviewer));
        round.setRequiresQuestionScreen(request.getRequiresQuestionScreen() != null ? request.getRequiresQuestionScreen() : defaultQuestion);
        round.setRequiresCodingScreen(request.getRequiresCodingScreen() != null ? request.getRequiresCodingScreen() : defaultCoding);
        round.setGroupRound(request.getIsGroupRound() != null ? request.getIsGroupRound() : defaultGroup);
        round.setElimination(request.getIsElimination() != null ? request.getIsElimination() : true);
        round.setMeetingLink(request.getMeetingLink() != null && !request.getMeetingLink().isBlank() ? request.getMeetingLink().trim() : null);
        round.setVenueAddress(venue != null && !venue.isBlank() ? venue : null);
        round.setScheduledAt(request.getScheduledAt());
        round.setInstructions(request.getInstructions() != null && !request.getInstructions().isBlank() ? request.getInstructions().trim() : null);
        round.setAiConducted(isAi);
        round.setAiQuestionCount(request.getAiQuestionCount() != null ? request.getAiQuestionCount() : 5);
        round.setAiDifficulty(request.getAiDifficulty() != null && !request.getAiDifficulty().isBlank() ? request.getAiDifficulty().trim() : "MEDIUM");
        round.setAiTopics(request.getAiTopics() != null && !request.getAiTopics().isBlank() ? request.getAiTopics().trim() : null);
        round.setAiQuestionStyle(request.getAiQuestionStyle() != null && !request.getAiQuestionStyle().isBlank() ? request.getAiQuestionStyle().trim() : null);
        round.setAiUseResumeSkills(request.getAiUseResumeSkills() == null || request.getAiUseResumeSkills());

        return toResponse(roundRepository.save(round));
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.ROUNDS, key = "#hiringDriveId")
    public InterviewRoundResponse updateRound(UUID hiringDriveId, UUID roundId, CreateInterviewRoundRequest request) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round not found");
        }

        DeliveryMode deliveryMode = request.getDeliveryMode() != null
                ? request.getDeliveryMode()
                : DeliveryMode.ONLINE;
        String venue = request.getVenueAddress() != null ? request.getVenueAddress().trim() : null;
        if (deliveryMode == DeliveryMode.OFFLINE && (venue == null || venue.isBlank())) {
            throw new IllegalArgumentException("Venue address is required for OFFLINE rounds.");
        }

        String newName = request.getName().trim();
        if (!round.getName().equalsIgnoreCase(newName) && roundRepository.existsByHiringDriveIdAndName(hiringDriveId, newName)) {
            throw new ResourceAlreadyExistsException("A round with name '" + newName + "' already exists in this hiring drive");
        }

        round.setName(newName);
        round.setRoundType(request.getRoundType());
        if (request.getRoundOrder() != null) round.setRoundOrder(request.getRoundOrder());
        if (request.getCutoffScore() != null) round.setCutoffScore(request.getCutoffScore());
        round.setDeliveryMode(deliveryMode);
        if (request.getRequiresInterviewer() != null) round.setRequiresInterviewer(request.getRequiresInterviewer());
        if (request.getRequiresQuestionScreen() != null) round.setRequiresQuestionScreen(request.getRequiresQuestionScreen());
        if (request.getRequiresCodingScreen() != null) round.setRequiresCodingScreen(request.getRequiresCodingScreen());
        if (request.getIsGroupRound() != null) round.setGroupRound(request.getIsGroupRound());
        if (request.getIsElimination() != null) round.setElimination(request.getIsElimination());
        round.setMeetingLink(request.getMeetingLink() != null && !request.getMeetingLink().isBlank() ? request.getMeetingLink().trim() : null);
        round.setVenueAddress(venue != null && !venue.isBlank() ? venue : null);
        round.setScheduledAt(request.getScheduledAt());
        round.setInstructions(request.getInstructions() != null && !request.getInstructions().isBlank() ? request.getInstructions().trim() : null);
        boolean isAi = request.getRoundType() == RoundType.AI_INTERVIEW || Boolean.TRUE.equals(request.getAiConducted());
        round.setAiConducted(isAi);
        if (isAi) round.setRequiresInterviewer(false);
        if (request.getAiQuestionCount() != null) round.setAiQuestionCount(request.getAiQuestionCount());
        if (request.getAiDifficulty() != null && !request.getAiDifficulty().isBlank()) round.setAiDifficulty(request.getAiDifficulty().trim());
        round.setAiTopics(request.getAiTopics() != null && !request.getAiTopics().isBlank() ? request.getAiTopics().trim() : null);
        round.setAiQuestionStyle(request.getAiQuestionStyle() != null && !request.getAiQuestionStyle().isBlank() ? request.getAiQuestionStyle().trim() : null);
        if (request.getAiUseResumeSkills() != null) {
            round.setAiUseResumeSkills(request.getAiUseResumeSkills());
        }

        return toResponse(roundRepository.save(round));
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.ROUNDS, key = "#hiringDriveId")
    public void deleteRound(UUID hiringDriveId, UUID roundId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId) || round.isDeleted()) {
            throw new ResourceNotFoundException("Interview round not found");
        }
        // Soft delete so historical evaluations, sessions, and assignments remain intact without FK errors
        round.setDeleted(true);
        round.setDeletedAt(java.time.LocalDateTime.now());
        roundRepository.save(round);

        // Detach any candidate whose currentRound points to this soft-deleted round
        List<InterviewRound> remaining = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(hiringDriveId);
        InterviewRound fallbackRound = remaining.isEmpty() ? null : remaining.get(0);
        for (Candidate c : candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId)) {
            if (c.getCurrentRound() != null && c.getCurrentRound().getId().equals(roundId)) {
                c.setCurrentRound(fallbackRound);
                candidateRepository.save(c);
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.ROUNDS, key = "#hiringDriveId")
    public List<InterviewRoundResponse> getRoundsForHiringDrive(UUID hiringDriveId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());

        return roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(hiringDriveId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public int shortlistCandidates(UUID hiringDriveId, UUID roundId, ShortlistCandidatesRequest request) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveCompanyHiringDrive(hiringDriveId, company.getId());

        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round not found");
        }

        InterviewRound nextRound = null;
        if (request.getNextRoundId() != null) {
            nextRound = roundRepository.findById(request.getNextRoundId())
                    .orElseThrow(() -> new ResourceNotFoundException("Next interview round not found"));
        }

        int count = 0;
        Set<UUID> shortlistedSet = new HashSet<>(request.getCandidateIds());
        for (UUID candidateId : request.getCandidateIds()) {
            EvaluationResult result = evaluationResultRepository
                    .findByCandidateIdAndHiringDriveIdAndInterviewRoundId(candidateId, hiringDriveId, roundId)
                    .orElseGet(() -> {
                        Candidate c = candidateRepository.findById(candidateId)
                                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found: " + candidateId));
                        EvaluationResult er = new EvaluationResult();
                        er.setCandidate(c);
                        er.setHiringDrive(drive);
                        er.setInterviewRound(round);
                        er.setTotalScore(0.0);
                        return er;
                    });

            result.setShortlisted(true);
            evaluationResultRepository.save(result);

            Candidate candidate = result.getCandidate();
            if (nextRound != null) {
                candidate.setCurrentRound(nextRound);
                candidateRepository.save(candidate);
            }
            count++;

            if (request.isSendEmail() && candidate.getEmail() != null && !candidate.getEmail().isBlank()) {
                String nextInfo = nextRound != null
                        ? "You have been shortlisted to advance to " + nextRound.getName() + "."
                        : "You have been shortlisted from " + round.getName() + " for the next stage.";
                String body = String.format(
                        "Hi %s,%n%nGreat news! Based on your performance in %s for %s at %s, %s%n%n" +
                        "Check your Candidate Portal (%s/candidate/dashboard) for test links, call links, or venue details.%n%nBest regards,%n%s Hiring Team",
                        candidate.getFullName(),
                        round.getName(),
                        drive.getTitle(),
                        company.getName(),
                        nextInfo,
                        frontendUrl,
                        company.getName()
                );
                emailQueueService.enqueueHiringEmail(
                        company.getId(),
                        candidate.getEmail(),
                        candidate.getFullName(),
                        String.format("Shortlisted for next round — %s (%s)", drive.getTitle(), company.getName()),
                        body
                );
            }
        }

        if (Boolean.TRUE.equals(request.getRejectRemaining())) {
            Set<UUID> scored = evaluationResultRepository
                    .findByHiringDriveIdAndInterviewRoundIdOrderByTotalScoreDesc(hiringDriveId, roundId)
                    .stream().filter(r -> r.getTotalScore() != null).map(r -> r.getCandidate().getId())
                    .collect(java.util.stream.Collectors.toSet());
            List<InterviewRound> allRounds = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(hiringDriveId);
            int minOrder = allRounds.stream().mapToInt(InterviewRound::getRoundOrder).min().orElse(1);
            List<Candidate> eligible = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId).stream()
                    .filter(c -> c.getStatus() != CandidateStatus.REJECTED && c.getStatus() != CandidateStatus.SELECTED)
                    .filter(c -> isCandidateEligibleForRound(c, round, minOrder))
                    .filter(c -> scored.contains(c.getId()) && !shortlistedSet.contains(c.getId()))
                    .toList();
            for (Candidate dropped : eligible) {
                dropped.setStatus(CandidateStatus.REJECTED);
                dropped.setEliminatedRoundId(round.getId());
                dropped.setEliminatedRoundName(round.getName());
                dropped.setDecisionNotes("Did not clear " + round.getName());
                candidateRepository.save(dropped);

                if (request.isSendEmail() && dropped.getEmail() != null && !dropped.getEmail().isBlank()) {
                    emailQueueService.enqueueHiringEmail(
                            company.getId(),
                            dropped.getEmail(),
                            dropped.getFullName(),
                            "Application Update — " + drive.getTitle(),
                            String.format(
                                    "Hi %s,%n%nThank you for participating in %s for %s at %s. " +
                                    "Unfortunately, you have not been shortlisted for the next round.%n%n" +
                                    "We appreciate your time and wish you the best.%n%nBest regards,%n%s Hiring Team",
                                    dropped.getFullName(), round.getName(), drive.getTitle(), company.getName(), company.getName()
                            )
                    );
                }
            }
        }
        return count;
    }

    @Override
    @Transactional
    public Map<String, Integer> autoShortlistByCutoff(UUID hiringDriveId, UUID roundId, AutoShortlistRequest request) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round not found");
        }

        double minScore = request.getMinScore() != null
                ? request.getMinScore()
                : (round.getCutoffScore() != null ? round.getCutoffScore() : 0.0);

        List<EvaluationResult> results = evaluationResultRepository
                .findByHiringDriveIdAndInterviewRoundIdOrderByTotalScoreDesc(hiringDriveId, roundId);

        List<UUID> selectedIds = results.stream()
                .filter(er -> er.getCandidate().getStatus() != CandidateStatus.REJECTED)
                .filter(er -> er.getTotalScore() != null && er.getTotalScore() >= minScore)
                .limit(request.getTopN() != null && request.getTopN() > 0 ? request.getTopN() : Long.MAX_VALUE)
                .map(er -> er.getCandidate().getId())
                .toList();

        if (selectedIds.isEmpty()) {
            return Map.of("shortlistedCount", 0);
        }

        ShortlistCandidatesRequest sr = new ShortlistCandidatesRequest();
        sr.setCandidateIds(selectedIds);
        sr.setNextRoundId(request.getNextRoundId());
        sr.setSendEmail(request.isSendEmail());
        sr.setRejectRemaining(request.getRejectRemaining());
        int count = shortlistCandidates(hiringDriveId, roundId, sr);
        return Map.of("shortlistedCount", count);
    }

    @Override
    @Transactional
    public int recordBulkRoundScores(UUID hiringDriveId, UUID roundId, BulkRoundScoreRequest request) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveCompanyHiringDrive(hiringDriveId, company.getId());

        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round not found");
        }

        int savedCount = 0;
        for (BulkRoundScoreRequest.CandidateScoreEntry entry : request.getScores()) {
            Candidate candidate = candidateRepository.findById(entry.getCandidateId())
                    .orElseThrow(() -> new ResourceNotFoundException("Candidate not found: " + entry.getCandidateId()));
            if (!candidate.getHiringDrive().getId().equals(hiringDriveId)) {
                throw new ResourceNotFoundException("Candidate does not belong to this hiring drive");
            }

            EvaluationResult result = evaluationResultRepository
                    .findByCandidateIdAndHiringDriveIdAndInterviewRoundId(
                            candidate.getId(), hiringDriveId, roundId)
                    .orElseGet(() -> {
                        EvaluationResult r = new EvaluationResult();
                        r.setCandidate(candidate);
                        r.setHiringDrive(drive);
                        r.setInterviewRound(round);
                        return r;
                    });
            double reviewedScore = Math.round(entry.getScore() * 100.0) / 100.0;
            if (round.isAiConducted() || round.getRoundType() == RoundType.AI_INTERVIEW) {
                var session = aiSessionRepository.findByCandidateIdAndInterviewRoundId(candidate.getId(), roundId)
                        .filter(s -> s.getStatus() == SessionStatus.COMPLETED)
                        .orElseThrow(() -> new IllegalArgumentException("Only completed AI interviews can be reviewed."));
                session.setOverallScore(reviewedScore);
                session.setAiSummary("The hiring team reviewed the transcript and recorded the overall score.");
                aiSessionRepository.save(session);
            }
            result.setTotalScore(reviewedScore);
            evaluationResultRepository.save(result);
            savedCount++;
        }
        return savedCount;
    }

    @Override
    @Transactional
    public int inviteCandidatesToRound(UUID hiringDriveId, UUID roundId) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveCompanyHiringDrive(hiringDriveId, company.getId());
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round not found");
        }

        List<InterviewRound> allRounds = roundRepository.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(hiringDriveId);
        boolean firstRound = !allRounds.isEmpty() && allRounds.getFirst().getId().equals(roundId);

        List<Candidate> candidates = candidateRepository.findAwaitingParticipation(hiringDriveId, roundId)
                .stream()
                .filter(c -> c.getStatus() != CandidateStatus.REJECTED && c.getStatus() != CandidateStatus.SELECTED && c.getEmail() != null && !c.getEmail().isBlank())
                .filter(c -> c.getCurrentRound() == null ? firstRound : c.getCurrentRound().getId().equals(roundId))
                .toList();

        String portalUrl = frontendUrl + "/candidate/dashboard";
        int invited = 0;
        for (Candidate c : candidates) {
            StringBuilder body = new StringBuilder();
            body.append("Hi ").append(c.getFullName()).append(",\n\n");
            body.append("You are invited to the round: ").append(round.getName())
                .append(" (").append(round.getRoundType()).append(" - ").append(round.getDeliveryMode()).append(")")
                .append(" for ").append(drive.getTitle()).append(" at ").append(company.getName()).append(".\n\n");

            if (round.getScheduledAt() != null) {
                body.append("Scheduled Time: ").append(round.getScheduledAt()).append("\n");
            }
            if (round.getDeliveryMode() == DeliveryMode.OFFLINE) {
                body.append("Venue Address: ").append(round.getVenueAddress() != null ? round.getVenueAddress() : "TBA").append("\n");
            } else {
                if (round.getMeetingLink() != null && !round.getMeetingLink().isBlank()) {
                    body.append(round.isGroupRound() ? "Group Room / Call Link: " : "Meeting Link: ")
                        .append(round.getMeetingLink()).append("\n");
                }
                if (round.getRoundType() == RoundType.ASSESSMENT || round.getRoundType() == RoundType.CODING
                        || round.isAiConducted() || round.isRequiresCodingScreen() || round.isRequiresQuestionScreen()) {
                    body.append("Candidate Portal (Start Test): ").append(portalUrl).append("\n");
                }
            }
            if (round.getInstructions() != null && !round.getInstructions().isBlank()) {
                body.append("\nInstructions:\n").append(round.getInstructions()).append("\n");
            }
            body.append("\nBest regards,\n").append(company.getName()).append(" Hiring Team");

            if (emailQueueService.enqueueHiringEmail(
                    company.getId(),
                    c.getEmail(),
                    c.getFullName(),
                    "Invitation: " + round.getName() + " — " + drive.getTitle(),
                    body.toString()
            ) != null) invited++;
        }
        return invited;
    }

    private boolean isCandidateEligibleForRound(Candidate c, InterviewRound round, int minRoundOrder) {
        if (c.getCurrentRound() == null) {
            return round.getRoundOrder() <= minRoundOrder;
        }
        return round.getId().equals(c.getCurrentRound().getId());
    }

    private HiringDrive resolveCompanyHiringDrive(UUID hiringDriveId, UUID companyId) {
        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!hiringDrive.getCompany().getId().equals(companyId)) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }
        return hiringDrive;
    }

    private InterviewRoundResponse toResponse(InterviewRound round) {
        return InterviewRoundResponse.builder()
                .id(round.getId())
                .hiringDriveId(round.getHiringDrive().getId())
                .name(round.getName())
                .roundType(round.getRoundType())
                .roundOrder(round.getRoundOrder())
                .cutoffScore(round.getCutoffScore())
                .deliveryMode(round.getDeliveryMode())
                .requiresInterviewer(round.isRequiresInterviewer())
                .requiresQuestionScreen(round.isRequiresQuestionScreen())
                .requiresCodingScreen(round.isRequiresCodingScreen())
                .isGroupRound(round.isGroupRound())
                .isElimination(round.isElimination())
                .meetingLink(round.getMeetingLink())
                .venueAddress(round.getVenueAddress())
                .scheduledAt(round.getScheduledAt())
                .instructions(round.getInstructions())
                .aiConducted(round.isAiConducted())
                .aiQuestionCount(round.getAiQuestionCount())
                .aiDifficulty(round.getAiDifficulty())
                .aiTopics(round.getAiTopics())
                .aiQuestionStyle(round.getAiQuestionStyle())
                .aiUseResumeSkills(round.isAiUseResumeSkills())
                .build();
    }
}
