package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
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

import java.util.List;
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
        boolean defaultInterviewer = type == RoundType.TECHNICAL || type == RoundType.HR || type == RoundType.GD;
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
        round.setRequiresInterviewer(request.getRequiresInterviewer() != null ? request.getRequiresInterviewer() : defaultInterviewer);
        round.setRequiresQuestionScreen(request.getRequiresQuestionScreen() != null ? request.getRequiresQuestionScreen() : defaultQuestion);
        round.setRequiresCodingScreen(request.getRequiresCodingScreen() != null ? request.getRequiresCodingScreen() : defaultCoding);
        round.setGroupRound(request.getIsGroupRound() != null ? request.getIsGroupRound() : defaultGroup);
        round.setMeetingLink(request.getMeetingLink() != null && !request.getMeetingLink().isBlank() ? request.getMeetingLink().trim() : null);
        round.setVenueAddress(venue != null && !venue.isBlank() ? venue : null);
        round.setScheduledAt(request.getScheduledAt());
        round.setInstructions(request.getInstructions() != null && !request.getInstructions().isBlank() ? request.getInstructions().trim() : null);

        return toResponse(roundRepository.save(round));
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.ROUNDS, key = "#hiringDriveId")
    public List<InterviewRoundResponse> getRoundsForHiringDrive(UUID hiringDriveId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());

        return roundRepository.findByHiringDriveIdOrderByCreatedAtAsc(hiringDriveId)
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
        for (UUID candidateId : request.getCandidateIds()) {
            EvaluationResult result = evaluationResultRepository
                    .findByCandidateIdAndHiringDriveIdAndInterviewRoundId(candidateId, hiringDriveId, roundId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Evaluation result not found for candidate " + candidateId + " in this round"));

            result.setShortlisted(true);
            evaluationResultRepository.save(result);
            count++;

            if (request.isSendEmail()) {
                Candidate candidate = result.getCandidate();
                String nextInfo = nextRound != null
                        ? "You have been shortlisted to advance to **" + nextRound.getName() + "**."
                        : "You have been shortlisted from **" + round.getName() + "** for the next stage.";
                String body = String.format(
                        "Hi %s,%n%nGreat news! Based on your performance in %s for %s at %s, %s%n%n" +
                        "Our team will share the upcoming schedule shortly.%n%nBest regards,%n%s Hiring Team",
                        candidate.getFullName(),
                        round.getName(),
                        drive.getTitle(),
                        company.getName(),
                        nextInfo.replace("**", ""),
                        company.getName()
                );
                emailQueueService.enqueue(
                        company.getId(),
                        candidate.getEmail(),
                        candidate.getFullName(),
                        String.format("Shortlisted for next round — %s (%s)", drive.getTitle(), company.getName()),
                        body
                );
            }
        }
        return count;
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
            result.setTotalScore(Math.round(entry.getScore() * 100.0) / 100.0);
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

        List<Candidate> candidates = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId)
                .stream()
                .filter(c -> c.getStatus() != CandidateStatus.REJECTED && c.getEmail() != null && !c.getEmail().isBlank())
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
                        || round.isRequiresCodingScreen() || round.isRequiresQuestionScreen()) {
                    body.append("Candidate Portal (Start Test): ").append(portalUrl).append("\n");
                }
            }
            if (round.getInstructions() != null && !round.getInstructions().isBlank()) {
                body.append("\nInstructions:\n").append(round.getInstructions()).append("\n");
            }
            body.append("\nBest regards,\n").append(company.getName()).append(" Hiring Team");

            emailQueueService.enqueue(
                    c.getId(),
                    c.getEmail(),
                    c.getFullName(),
                    "Invitation: " + round.getName() + " — " + drive.getTitle(),
                    body.toString()
            );
            invited++;
        }
        return invited;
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
                .meetingLink(round.getMeetingLink())
                .venueAddress(round.getVenueAddress())
                .scheduledAt(round.getScheduledAt())
                .instructions(round.getInstructions())
                .build();
    }
}
