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
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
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

        InterviewRound round = new InterviewRound();
        round.setHiringDrive(hiringDrive);
        round.setName(request.getName());
        round.setRoundType(request.getRoundType());
        round.setRoundOrder(request.getRoundOrder() != null ? request.getRoundOrder() : 1);
        round.setCutoffScore(request.getCutoffScore() != null ? request.getCutoffScore() : 0.0);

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
                .build();
    }
}
