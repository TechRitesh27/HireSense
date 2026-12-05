package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.dto.response.OverallRankedCandidateResponse;
import com.p99softtraining.hiresense.dto.response.RankedCandidateResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.InterviewSession;
import com.p99softtraining.hiresense.entity.SessionQuestionEval;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.enums.Verdict;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewSessionRepository;
import com.p99softtraining.hiresense.repository.SessionQuestionEvalRepository;
import com.p99softtraining.hiresense.service.RankingService;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RankingServiceImpl implements RankingService {

    private final EvaluationResultRepository evaluationResultRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final InterviewSessionRepository sessionRepository;
    private final SessionQuestionEvalRepository evalRepository;
    private final SecurityService securityService;

    @Override
    @Transactional(readOnly = true)
    public List<RankedCandidateResponse> getRankedResults(UUID hiringDriveId, UUID roundId) {
        Company company = securityService.getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied: hiring drive does not belong to your company");
        }

        List<EvaluationResult> results =
                evaluationResultRepository.findByHiringDriveIdAndInterviewRoundIdOrderByTotalScoreDesc(
                        hiringDriveId, roundId);

        // Apply standard competition ranking (1,2,2,4,...)
        List<RankedCandidateResponse> ranked = new ArrayList<>();
        int rank = 1;
        for (int i = 0; i < results.size(); i++) {
            if (i > 0) {
                Double prev = results.get(i - 1).getTotalScore();
                Double curr = results.get(i).getTotalScore();
                double prevScore = prev != null ? prev : 0.0;
                double currScore = curr != null ? curr : 0.0;
                if (currScore < prevScore) {
                    rank = i + 1;
                }
            }
            EvaluationResult r = results.get(i);
            ranked.add(RankedCandidateResponse.builder()
                    .rank(rank)
                    .candidateId(r.getCandidate().getId())
                    .fullName(r.getCandidate().getFullName())
                    .email(r.getCandidate().getEmail())
                    .roundScore(r.getTotalScore() != null ? r.getTotalScore() : 0.0)
                    .shortlisted(r.isShortlisted())
                    .build());
        }
        return ranked;
    }

    @Override
    @Transactional(readOnly = true)
    public List<OverallRankedCandidateResponse> getOverallRankedResults(UUID hiringDriveId) {
        Company company = securityService.getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied: hiring drive does not belong to your company");
        }

        List<EvaluationResult> allResults =
                evaluationResultRepository.findByHiringDriveIdOrderByTotalScoreDesc(hiringDriveId);

        if (allResults.isEmpty()) {
            return List.of();
        }

        // Group round results per candidate
        Map<UUID, List<EvaluationResult>> resultsByCandidate = new LinkedHashMap<>();
        for (EvaluationResult r : allResults) {
            resultsByCandidate.computeIfAbsent(r.getCandidate().getId(), k -> new ArrayList<>()).add(r);
        }

        // Preload completed sessions in this drive to compute skill-wise evidence
        List<InterviewSession> completedSessions = sessionRepository.findByInterviewRound_HiringDriveId(hiringDriveId)
                .stream()
                .filter(s -> s.getStatus() == SessionStatus.COMPLETED)
                .toList();

        Map<UUID, Map<String, int[]>> skillStatsByCandidate = new LinkedHashMap<>();
        for (InterviewSession session : completedSessions) {
            UUID candId = session.getCandidate().getId();
            Map<String, int[]> skillMap = skillStatsByCandidate.computeIfAbsent(candId, k -> new LinkedHashMap<>());
            List<SessionQuestionEval> evals = evalRepository.findByInterviewSessionId(session.getId());
            for (SessionQuestionEval ev : evals) {
                if (ev.getVerdict() == null) continue;
                String rawSkill = ev.getInterviewQuestion().getSkill();
                String skillName = (rawSkill == null || rawSkill.isBlank()) ? "General" : rawSkill.trim();
                int[] counts = skillMap.computeIfAbsent(skillName, k -> new int[3]); // [good, avg, poor]
                if (ev.getVerdict() == Verdict.GOOD) counts[0]++;
                else if (ev.getVerdict() == Verdict.AVERAGE) counts[1]++;
                else if (ev.getVerdict() == Verdict.POOR) counts[2]++;
            }
        }

        List<OverallRankedCandidateResponse> entries = new ArrayList<>();
        for (Map.Entry<UUID, List<EvaluationResult>> entry : resultsByCandidate.entrySet()) {
            List<EvaluationResult> candResults = entry.getValue();
            Candidate candidate = candResults.get(0).getCandidate();

            List<OverallRankedCandidateResponse.RoundScoreItem> roundScores = candResults.stream()
                    .filter(r -> r.getInterviewRound() != null)
                    .map(r -> OverallRankedCandidateResponse.RoundScoreItem.builder()
                            .roundId(r.getInterviewRound().getId())
                            .roundName(r.getInterviewRound().getName())
                            .score(r.getTotalScore() != null ? r.getTotalScore() : 0.0)
                            .build())
                    .toList();

            double overallScore = candResults.stream()
                    .mapToDouble(r -> r.getTotalScore() != null ? r.getTotalScore() : 0.0)
                    .average()
                    .orElse(0.0);
            overallScore = Math.round(overallScore * 100.0) / 100.0;

            Map<String, int[]> skillMap = skillStatsByCandidate.getOrDefault(candidate.getId(), Map.of());
            List<OverallRankedCandidateResponse.SkillEvidenceItem> skillEvidence = skillMap.entrySet().stream()
                    .map(se -> OverallRankedCandidateResponse.SkillEvidenceItem.builder()
                            .skill(se.getKey())
                            .goodCount(se.getValue()[0])
                            .averageCount(se.getValue()[1])
                            .poorCount(se.getValue()[2])
                            .totalEvaluated(se.getValue()[0] + se.getValue()[1] + se.getValue()[2])
                            .build())
                    .toList();

            entries.add(OverallRankedCandidateResponse.builder()
                    .rank(0)
                    .candidateId(candidate.getId())
                    .fullName(candidate.getFullName())
                    .email(candidate.getEmail())
                    .status(candidate.getStatus())
                    .decisionNotes(candidate.getDecisionNotes())
                    .overallScore(overallScore)
                    .roundsCompleted(candResults.size())
                    .roundScores(roundScores)
                    .skillEvidence(skillEvidence)
                    .build());
        }

        // Sort by overallScore DESC and assign standard competition ranks (1, 2, 2, 4...)
        entries.sort(Comparator.comparingDouble(OverallRankedCandidateResponse::getOverallScore).reversed());

        List<OverallRankedCandidateResponse> ranked = new ArrayList<>(entries.size());
        int rank = 1;
        for (int i = 0; i < entries.size(); i++) {
            if (i > 0 && entries.get(i).getOverallScore() < entries.get(i - 1).getOverallScore()) {
                rank = i + 1;
            }
            OverallRankedCandidateResponse item = entries.get(i);
            ranked.add(OverallRankedCandidateResponse.builder()
                    .rank(rank)
                    .candidateId(item.getCandidateId())
                    .fullName(item.getFullName())
                    .email(item.getEmail())
                    .status(item.getStatus())
                    .decisionNotes(item.getDecisionNotes())
                    .overallScore(item.getOverallScore())
                    .roundsCompleted(item.getRoundsCompleted())
                    .roundScores(item.getRoundScores())
                    .skillEvidence(item.getSkillEvidence())
                    .build());
        }
        return ranked;
    }
}
