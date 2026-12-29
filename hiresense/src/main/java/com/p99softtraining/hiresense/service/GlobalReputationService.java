package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateAccountProfile;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.InterviewSession;
import com.p99softtraining.hiresense.entity.SessionQuestionEval;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.enums.Verdict;
import com.p99softtraining.hiresense.repository.CandidateAccountProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.InterviewSessionRepository;
import com.p99softtraining.hiresense.repository.SessionQuestionEvalRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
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
public class GlobalReputationService {

    private final CandidateAccountProfileRepository accountProfileRepository;
    private final UserRepository userRepository;
    private final CandidateRepository candidateRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final InterviewSessionRepository sessionRepository;
    private final SessionQuestionEvalRepository evalRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getMyReputation(User user) {
        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId()).orElse(null);
        Map<String, Object> rep = computeStatsForEmail(user.getFullName(), user.getEmail(), profile);

        List<Map<String, Object>> board = profile != null && profile.isShareTrackRecord() ? getGlobalLeaderboard(null, 0) : List.of();
        int totalRanked = board.size();
        Integer myRank = null;
        for (Map<String, Object> entry : board) {
            if (user.getEmail().equalsIgnoreCase((String) entry.get("email"))) {
                myRank = (Integer) entry.get("rank");
                break;
            }
        }
        rep.put("globalRank", myRank);
        rep.put("totalPublicCandidates", totalRanked);
        rep.put("shareTrackRecord", profile != null && profile.isShareTrackRecord());
        return rep;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPublicReputationByEmail(String email) {
        if (email == null || email.isBlank()) return null;
        User user = userRepository.findByEmail(email.trim()).orElse(null);
        if (user == null) return null;
        CandidateAccountProfile profile = accountProfileRepository.findByUserId(user.getId()).orElse(null);
        if (profile == null || !profile.isShareTrackRecord()) return null;

        Map<String, Object> rep = computeStatsForEmail(user.getFullName(), user.getEmail(), profile);
        List<Map<String, Object>> board = getGlobalLeaderboard(null, 0);
        for (Map<String, Object> entry : board) {
            if (user.getEmail().equalsIgnoreCase((String) entry.get("email"))) {
                rep.put("globalRank", entry.get("rank"));
                rep.put("totalPublicCandidates", board.size());
                break;
            }
        }
        return rep;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getGlobalLeaderboard(String search, int minPoints) {
        List<CandidateAccountProfile> optedInProfiles = accountProfileRepository.findByShareTrackRecordTrue();
        List<Map<String, Object>> entries = new ArrayList<>();

        for (CandidateAccountProfile p : optedInProfiles) {
            User u = p.getUser();
            if (u == null || u.getEmail() == null) continue;
            Map<String, Object> stats = computeStatsForEmail(u.getFullName(), u.getEmail(), p);
            int pts = (int) stats.get("totalPoints");
            if (pts < minPoints) continue;

            if (search != null && !search.isBlank()) {
                String q = search.trim().toLowerCase();
                String name = u.getFullName() != null ? u.getFullName().toLowerCase() : "";
                String role = p.getCurrentRole() != null ? p.getCurrentRole().toLowerCase() : "";
                String college = p.getCollegeName() != null ? p.getCollegeName().toLowerCase() : "";
                @SuppressWarnings("unchecked")
                List<String> skills = (List<String>) stats.get("verifiedSkills");
                boolean skillMatch = skills != null && skills.stream().anyMatch(s -> s.toLowerCase().contains(q));
                if (!name.contains(q) && !role.contains(q) && !college.contains(q) && !skillMatch) {
                    continue;
                }
            }
            entries.add(stats);
        }

        entries.sort(Comparator.comparingInt((Map<String, Object> m) -> (int) m.get("totalPoints")).reversed());

        int rank = 1;
        for (int i = 0; i < entries.size(); i++) {
            if (i > 0 && (int) entries.get(i).get("totalPoints") < (int) entries.get(i - 1).get("totalPoints")) {
                rank = i + 1;
            }
            entries.get(i).put("rank", rank);
        }
        return entries;
    }

    private Map<String, Object> computeStatsForEmail(String fullName, String email, CandidateAccountProfile profile) {
        List<Candidate> apps = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(email);

        int roundsEvaluated = 0;
        int roundsCleared = 0;
        double scoreSum = 0.0;
        double bestScore = 0.0;
        var achievements = new Achievements();
        int points = 0;

        for (Candidate app : apps) {
            List<EvaluationResult> evals = evaluationResultRepository
                    .findAllByCandidateIdAndHiringDriveId(app.getId(), app.getHiringDrive().getId());
            for (EvaluationResult er : evals) {
                if (er.getTotalScore() == null) continue;
                double s = er.getTotalScore();
                roundsEvaluated++;
                scoreSum += s;
                bestScore = Math.max(bestScore, s);
                if (s >= 60) points += 20;

                if (er.isShortlisted()) {
                    roundsCleared++;
                    points += 50;
                }
                if (s >= 90.0) points += 60;
                else if (s >= 80.0) points += 30;

                if (er.getInterviewRound() != null) achievements.record(app.getHiringDrive().getId(),
                        er.getInterviewRound().getId(),er.getInterviewRound().getRoundType(),s);
            }
        }
        int offerMilestones = (int) apps.stream().filter(a -> a.getStatus() == CandidateStatus.SELECTED).count();
        points += offerMilestones * 100;

        // Verified skill mastery from completed interview sessions
        Map<String, Integer> goodSkillCounts = new LinkedHashMap<>();
        for (Candidate app : apps) {
            List<InterviewSession> sessions = sessionRepository.findByCandidateIdAndStatus(app.getId(), SessionStatus.COMPLETED);
            for (InterviewSession s : sessions) {
                for (SessionQuestionEval ev : evalRepository.findByInterviewSessionId(s.getId())) {
                    if (ev.getVerdict() == Verdict.GOOD && ev.getInterviewQuestion() != null) {
                        String sk = ev.getInterviewQuestion().getSkill();
                        if (sk != null && !sk.isBlank()) {
                            goodSkillCounts.merge(sk.trim(), 1, Integer::sum);
                        }
                    }
                }
            }
        }

        List<String> verifiedSkills = goodSkillCounts.entrySet().stream()
                .filter(e -> e.getValue() >= 4)
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(Map.Entry::getKey)
                .limit(6)
                .toList();
        points += verifiedSkills.size() * 40;

        var goals = achievements.goals(verifiedSkills.size());
        var medals = goals.stream().filter(goal -> Boolean.TRUE.equals(goal.get("earned"))).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("fullName", fullName);
        out.put("email", email);
        out.put("experienceType", profile != null ? profile.getExperienceType() : "FRESHER");
        out.put("experienceYears", profile != null ? profile.getExperienceYears() : 0.0);
        out.put("currentRole", profile != null ? profile.getCurrentRole() : null);
        out.put("currentCompany", profile != null ? profile.getCurrentCompany() : null);
        out.put("collegeName", profile != null ? profile.getCollegeName() : null);
        out.put("resumeUrl", profile != null ? profile.getResumeUrl() : null);
        out.put("totalPoints", points);
        out.put("drivesParticipated", apps.size());
        out.put("roundsEvaluated", roundsEvaluated);
        out.put("roundsCleared", roundsCleared);
        out.put("averageScore", roundsEvaluated > 0 ? Math.round((scoreSum / roundsEvaluated) * 10.0) / 10.0 : 0.0);
        out.put("bestScore", Math.round(bestScore * 10.0) / 10.0);
        out.put("verifiedSkills", verifiedSkills);
        out.put("medals", medals);
        out.put("achievements", goals);
        return out;
    }


}
