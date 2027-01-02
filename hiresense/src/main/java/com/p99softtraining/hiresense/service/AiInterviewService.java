package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.AiInterviewSession;
import com.p99softtraining.hiresense.entity.AiInterviewTurn;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateProfile;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.RoundType;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.AiInterviewSessionRepository;
import com.p99softtraining.hiresense.repository.AiInterviewTurnRepository;
import com.p99softtraining.hiresense.repository.CandidateProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AiInterviewService {

    private final AiInterviewSessionRepository sessionRepository;
    private final AiInterviewTurnRepository turnRepository;
    private final InterviewRoundRepository roundRepository;
    private final CandidateRepository candidateRepository;
    private final CandidateProfileRepository profileRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final SecurityService securityService;
    private final AiInterviewerEngineService engineService;

    @Transactional
    public Map<String, Object> startOrResumeForCandidate(UUID roundId) {
        User user = securityService.getCurrentUser();
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.isAiConducted() && round.getRoundType() != RoundType.AI_INTERVIEW) {
            throw new IllegalStateException("This round is not configured as an AI-conducted interview.");
        }

        HiringDrive drive = round.getHiringDrive();
        Candidate candidate = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(drive.getId()).stream()
                .filter(c -> c.getEmail() != null && c.getEmail().equalsIgnoreCase(user.getEmail()))
                .findFirst()
                .orElseThrow(() -> new AccessDeniedException("You are not registered for this hiring drive."));

        if (candidate.getStatus() == CandidateStatus.REJECTED) {
            throw new IllegalStateException("You are not eligible to start this round.");
        }

        AiInterviewSession session = sessionRepository.findByCandidateIdAndInterviewRoundId(candidate.getId(), roundId)
                .orElse(null);
        if (session != null) {
            return toSessionMap(session);
        }

        String resumeContext = round.isAiUseResumeSkills() ? buildResumeContext(candidate) : "";
        String topics = resolveTopics(round, drive, candidate);

        AiInterviewSession newSession = new AiInterviewSession();
        newSession.setHiringDrive(drive);
        newSession.setInterviewRound(round);
        newSession.setCandidate(candidate);
        newSession.setStatus(SessionStatus.IN_PROGRESS);
        newSession.setTotalQuestions(round.getAiQuestionCount() != null ? round.getAiQuestionCount() : 5);
        newSession.setCurrentQuestionIndex(1);
        newSession.setFollowupUsedForCurrent(false);
        AiInterviewSession savedSession = sessionRepository.save(newSession);

        AiInterviewerEngineService.OpeningQuestion opening = engineService.generateOpeningQuestion(
                drive.getTitle(),
                SkillSuggestionSupport.toPlainText(drive.getJobDescription()),
                topics,
                round.getAiDifficulty(),
                round.getAiQuestionStyle(),
                candidate.getFullName(),
                resumeContext
        );

        AiInterviewTurn firstTurn = new AiInterviewTurn();
        firstTurn.setAiSession(savedSession);
        firstTurn.setTurnOrder(1);
        firstTurn.setSkill(opening.skill());
        firstTurn.setQuestionText(opening.questionText());
        firstTurn.setFollowup(false);
        turnRepository.save(firstTurn);

        if (candidate.getStatus() == CandidateStatus.IMPORTED || candidate.getStatus() == CandidateStatus.ASSIGNED) {
            candidate.setStatus(CandidateStatus.INTERVIEW_IN_PROGRESS);
            candidate.setCurrentRound(round);
            candidateRepository.save(candidate);
        }

        return toSessionMap(savedSession);
    }

    @Transactional
    public Map<String, Object> submitAnswer(UUID sessionId, String answer) {
        User user = securityService.getCurrentUser();
        AiInterviewSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("AI interview session not found"));
        if (!session.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }
        if (session.getStatus() == SessionStatus.COMPLETED) {
            throw new IllegalStateException("This AI interview has already been completed.");
        }
        if (answer == null || answer.isBlank()) {
            throw new IllegalArgumentException("Please provide an answer before submitting.");
        }

        List<AiInterviewTurn> turns = turnRepository.findByAiSessionIdOrderByTurnOrderAsc(session.getId());
        AiInterviewTurn currentTurn = turns.stream()
                .filter(t -> t.getCandidateAnswer() == null)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No pending question found."));

        InterviewRound round = session.getInterviewRound();
        HiringDrive drive = session.getHiringDrive();
        String resumeContext = round.isAiUseResumeSkills() ? buildResumeContext(session.getCandidate()) : "";
        String topics = resolveTopics(round, drive, session.getCandidate());
        boolean canFollowUp = !session.isFollowupUsedForCurrent() && !currentTurn.isFollowup();
        boolean isLastCore = session.getCurrentQuestionIndex() >= session.getTotalQuestions();

        List<String> asked = turns.stream().map(AiInterviewTurn::getQuestionText).toList();
        List<String> coveredSkills = turns.stream()
                .map(AiInterviewTurn::getSkill)
                .filter(s -> s != null && !s.isBlank())
                .toList();
        AiInterviewerEngineService.TurnEvaluation eval = engineService.evaluateAndRespond(
                drive.getTitle(),
                drive.getJobDescription(),
                topics,
                round.getAiDifficulty(),
                round.getAiQuestionStyle(),
                resumeContext,
                currentTurn.getQuestionText(),
                currentTurn.getSkill(),
                answer.trim(),
                asked,
                coveredSkills,
                canFollowUp,
                isLastCore
        );

        currentTurn.setCandidateAnswer(answer.trim());
        currentTurn.setUnderstandingSummary(eval.understandingSummary());
        currentTurn.setScoreOutOf10(eval.scoreOutOf10());
        currentTurn.setVerdict(eval.verdict());
        currentTurn.setAiReply(eval.aiReply());
        currentTurn.setAnsweredAt(LocalDateTime.now());
        turnRepository.save(currentTurn);

        if ("FOLLOW_UP".equals(eval.action()) && !eval.nextQuestion().isBlank()) {
            session.setFollowupUsedForCurrent(true);
            sessionRepository.save(session);

            AiInterviewTurn fu = new AiInterviewTurn();
            fu.setAiSession(session);
            fu.setTurnOrder(turns.size() + 1);
            fu.setSkill(currentTurn.getSkill());
            fu.setQuestionText(eval.nextQuestion());
            fu.setFollowup(true);
            turnRepository.save(fu);
        } else if ("NEXT_QUESTION".equals(eval.action()) && !isLastCore && !eval.nextQuestion().isBlank()) {
            session.setCurrentQuestionIndex(session.getCurrentQuestionIndex() + 1);
            session.setFollowupUsedForCurrent(false);
            sessionRepository.save(session);

            AiInterviewTurn nextTurn = new AiInterviewTurn();
            nextTurn.setAiSession(session);
            nextTurn.setTurnOrder(turns.size() + 1);
            nextTurn.setSkill(eval.nextSkill() != null && !eval.nextSkill().isBlank() ? eval.nextSkill() : currentTurn.getSkill());
            nextTurn.setQuestionText(eval.nextQuestion());
            nextTurn.setFollowup(false);
            turnRepository.save(nextTurn);
        } else {
            finalizeSession(session);
        }

        return toSessionMap(session);
    }

    @Transactional
    public Map<String, Object> finishEarly(UUID sessionId) {
        User user = securityService.getCurrentUser();
        AiInterviewSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("AI interview session not found"));
        if (!session.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }
        if (session.getStatus() != SessionStatus.COMPLETED) {
            finalizeSession(session);
        }
        return toSessionMap(session);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAdminTranscripts(UUID hiringDriveId, UUID candidateId) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!drive.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        return sessionRepository.findByCandidateIdAndHiringDriveIdOrderByCreatedAtDesc(candidateId, hiringDriveId)
                .stream()
                .map(this::toSessionMap)
                .toList();
    }

    // Each core question carries equal weight, including any clarification.
    static Double overallScore(List<AiInterviewTurn> turns, int expected) {
        if (expected < 1 || turns.isEmpty()) return null;
        int core = 0;
        double total = 0;
        int previous = 0;
        for (AiInterviewTurn turn : turns) {
            Integer score = turn.getScoreOutOf10();
            if (turn.getCandidateAnswer() == null || score == null) return null;
            if (turn.isFollowup()) {
                total += (score - previous) / 2.0;
            } else {
                core++;
                previous = score;
                total += score;
            }
        }
        return core == expected ? Math.round(total * 1000 / core) / 100.0 : null;
    }

    private void finalizeSession(AiInterviewSession session) {
        List<AiInterviewTurn> turns = turnRepository.findByAiSessionIdOrderByTurnOrderAsc(session.getId());
        Double pct = overallScore(turns, session.getTotalQuestions());
        long answered = turns.stream().filter(t -> t.getCandidateAnswer() != null).count();
        String summary = pct == null
                ? "Review needed. The interview ended early or an answer could not be scored. No overall score was assigned."
                : "Completed " + session.getTotalQuestions() + " core questions with "
                    + (answered - session.getTotalQuestions()) + " follow-ups. See the transcript for evidence and feedback.";

        session.setOverallScore(pct);
        session.setAiSummary(summary);
        session.setStatus(SessionStatus.COMPLETED);
        session.setCompletedAt(LocalDateTime.now());
        sessionRepository.save(session);

        if (pct != null) {
            // Persist EvaluationResult for Rankings & Global Points
            EvaluationResult result = evaluationResultRepository
                    .findByCandidateIdAndHiringDriveIdAndInterviewRoundId(
                            session.getCandidate().getId(),
                            session.getHiringDrive().getId(),
                            session.getInterviewRound().getId())
                    .orElseGet(() -> {
                        EvaluationResult er = new EvaluationResult();
                        er.setHiringDrive(session.getHiringDrive());
                        er.setInterviewRound(session.getInterviewRound());
                        er.setCandidate(session.getCandidate());
                        return er;
                    });
            result.setTotalScore(pct);
            evaluationResultRepository.save(result);
        }

        Candidate cand = session.getCandidate();
        if (cand.getStatus() != CandidateStatus.SELECTED && cand.getStatus() != CandidateStatus.REJECTED) {
            cand.setStatus(CandidateStatus.INTERVIEW_COMPLETED);
            candidateRepository.save(cand);
        }
    }

    private Map<String, Object> toSessionMap(AiInterviewSession s) {
        List<AiInterviewTurn> turns = turnRepository.findByAiSessionIdOrderByTurnOrderAsc(s.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("hiringDriveId", s.getHiringDrive().getId());
        m.put("hiringDriveTitle", s.getHiringDrive().getTitle());
        m.put("roundId", s.getInterviewRound().getId());
        m.put("roundName", s.getInterviewRound().getName());
        m.put("candidateId", s.getCandidate().getId());
        m.put("candidateName", s.getCandidate().getFullName());
        m.put("status", s.getStatus().name());
        m.put("totalQuestions", s.getTotalQuestions());
        m.put("currentQuestionIndex", s.getCurrentQuestionIndex());
        m.put("overallScore", s.getOverallScore());
        m.put("aiSummary", s.getAiSummary());
        m.put("startedAt", s.getStartedAt());
        m.put("completedAt", s.getCompletedAt());
        m.put("turns", turns.stream().map(t -> {
            Map<String, Object> tm = new LinkedHashMap<>();
            tm.put("id", t.getId());
            tm.put("turnOrder", t.getTurnOrder());
            tm.put("skill", t.getSkill());
            tm.put("questionText", t.getQuestionText());
            tm.put("candidateAnswer", t.getCandidateAnswer());
            tm.put("aiReply", t.getAiReply());
            tm.put("understandingSummary", t.getUnderstandingSummary());
            tm.put("scoreOutOf10", t.getScoreOutOf10());
            tm.put("verdict", t.getVerdict() != null ? t.getVerdict().name() : null);
            tm.put("followup", t.isFollowup());
            tm.put("answeredAt", t.getAnsweredAt());
            return tm;
        }).toList());
        return m;
    }

    private String resolveTopics(InterviewRound round, HiringDrive drive, Candidate candidate) {
        StringBuilder combined = new StringBuilder();
        if (round.getAiTopics() != null && !round.getAiTopics().isBlank()) {
            combined.append(round.getAiTopics().trim());
        } else if (drive.getRequiredSkills() != null && !drive.getRequiredSkills().isBlank()) {
            combined.append(drive.getRequiredSkills().trim());
        }
        if (round.isAiUseResumeSkills() && candidate != null) {
            profileRepository.findByCandidateId(candidate.getId())
                    .map(CandidateProfile::getPrimarySkills)
                    .filter(s -> s != null && !s.isBlank())
                    .ifPresent(resumeSkills -> {
                        if (!combined.isEmpty()) combined.append(", ");
                        combined.append(resumeSkills.trim());
                    });
        }
        return combined.toString();
    }

    private String buildResumeContext(Candidate candidate) {
        return profileRepository.findByCandidateId(candidate.getId())
                .map(profile -> {
                    StringBuilder sb = new StringBuilder();
                    if (profile.getPrimarySkills() != null && !profile.getPrimarySkills().isBlank()) {
                        sb.append("Skills: ").append(profile.getPrimarySkills());
                    }
                    if (profile.getSecondarySkills() != null && !profile.getSecondarySkills().isBlank()) {
                        if (!sb.isEmpty()) sb.append(" | ");
                        sb.append("Secondary: ").append(profile.getSecondarySkills());
                    }
                    if (profile.getProjects() != null && !profile.getProjects().isEmpty()) {
                        String projNames = profile.getProjects().stream()
                                .limit(3)
                                .map(p -> p.getProjectName() + (p.getTechStack() != null ? " (" + p.getTechStack() + ")" : ""))
                                .reduce((a, b) -> a + ", " + b)
                                .orElse("");
                        if (!projNames.isBlank()) {
                            if (!sb.isEmpty()) sb.append(" | ");
                            sb.append("Projects: ").append(projNames);
                        }
                    }
                    return sb.toString();
                })
                .orElse("");
    }
}
