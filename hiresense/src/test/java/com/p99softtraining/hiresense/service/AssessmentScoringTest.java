package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.controller.CandidatePortalController;
import com.p99softtraining.hiresense.dto.request.SubmitAssessmentRequest;
import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.RoundType;
import com.p99softtraining.hiresense.repository.*;
import org.junit.jupiter.api.Test;

import com.p99softtraining.hiresense.dto.request.BulkRoundScoreRequest;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.service.impl.InterviewRoundServiceImpl;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.*;

class AssessmentScoringTest {
    private final EvaluationResultRepository results = mock(EvaluationResultRepository.class);

    @Test void codingOnlyWaitsForReview() throws Exception {
        submit("[]", RoundType.CODING);
        verifyNoInteractions(results);
    }

    @Test void mixedTestCannotBecomeReadyFromMultipleChoiceAlone() throws Exception {
        submit("[{\"id\":\"q1\",\"correctOptionIndex\":2}]", RoundType.CUSTOM);
        verifyNoInteractions(results);
    }

    @Test void mcqOnlyStillScores() throws Exception {
        submit("""
                [{"id":"q1","correctOptionIndex":2}]
                """, RoundType.ASSESSMENT);
        verify(results).save(argThat(r -> r.getTotalScore() == 100.0));
    }

    @Test void humanReviewUpdatesBothTranscriptAndRanking() {
        var security = mock(SecurityService.class);
        var candidates = mock(CandidateRepository.class);
        var rounds = mock(InterviewRoundRepository.class);
        var drives = mock(HiringDriveRepository.class);
        var sessions = mock(AiInterviewSessionRepository.class);
        var service = new InterviewRoundServiceImpl(rounds, drives, candidates, results, null, security, sessions);
        var company = new Company();
        company.setId(UUID.randomUUID());
        when(security.getCurrentUserCompany()).thenReturn(company);
        var drive = new HiringDrive();
        drive.setId(UUID.randomUUID());
        drive.setCompany(company);
        when(drives.findById(drive.getId())).thenReturn(Optional.of(drive));
        var round = new InterviewRound();
        round.setId(UUID.randomUUID());
        round.setHiringDrive(drive);
        round.setRoundType(RoundType.AI_INTERVIEW);
        when(rounds.findById(round.getId())).thenReturn(Optional.of(round));
        var candidate = new Candidate();
        candidate.setId(UUID.randomUUID());
        candidate.setHiringDrive(drive);
        when(candidates.findById(candidate.getId())).thenReturn(Optional.of(candidate));
        var session = new AiInterviewSession();
        session.setStatus(SessionStatus.COMPLETED);
        when(sessions.findByCandidateIdAndInterviewRoundId(candidate.getId(), round.getId()))
                .thenReturn(Optional.of(session));
        var request = new BulkRoundScoreRequest();
        var score = new BulkRoundScoreRequest.CandidateScoreEntry();
        score.setCandidateId(candidate.getId());
        score.setScore(85.0);
        request.setScores(List.of(score));
        service.recordBulkRoundScores(drive.getId(), round.getId(), request);
        verify(sessions).save(argThat(s -> s.getOverallScore() == 85));
        verify(results).save(argThat(r -> r.getTotalScore() == 85));
    }

    private void submit(String questions, RoundType type) throws Exception {
        var security = mock(SecurityService.class);
        var candidates = mock(CandidateRepository.class);
        var rounds = mock(InterviewRoundRepository.class);
        var assessments = mock(RoundAssessmentRepository.class);
        var submissions = mock(AssessmentSubmissionRepository.class);
        var controller = new CandidatePortalController(security, null, candidates, null, null, null,
                null, rounds, assessments, submissions, results, null, null, null);
        var user = new User();
        user.setEmail("applicant@example.test");
        when(security.getCurrentUser()).thenReturn(user);
        var drive = new HiringDrive();
        drive.setId(UUID.randomUUID());
        var candidate = new Candidate();
        candidate.setHiringDrive(drive);
        when(candidates.findByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail())).thenReturn(List.of(candidate));
        var round = new InterviewRound();
        round.setId(UUID.randomUUID());
        round.setRoundOrder(1);
        round.setHiringDrive(drive);
        round.setRoundType(type);
        when(rounds.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(drive.getId())).thenReturn(List.of(round));
        var assessment = new RoundAssessment();
        assessment.setInterviewRound(round);
        assessment.setQuestionsJson("{\"mcqs\":" + questions +
                (type == RoundType.CUSTOM ? ",\"codingChallenges\":[{\"id\":\"test\",\"title\":\"Question\",\"prompt\":\"Write a solution\"}]" : "") + "}");
        when(assessments.findByInterviewRoundId(round.getId())).thenReturn(Optional.of(assessment));
        var request = new SubmitAssessmentRequest();
        request.setMcqAnswers(Map.of("q1", 2));
        if (type == RoundType.CODING) request.setCodeSubmission("return 1;");
        controller.submitAssessment(round.getId(), request);
        verify(submissions).save(any(AssessmentSubmission.class));
    }
}
