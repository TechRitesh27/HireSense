package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest;
import com.p99softtraining.hiresense.dto.request.SubmitAssessmentRequest;
import com.p99softtraining.hiresense.dto.response.PublicDriveResponse;
import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.*;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/candidate-portal")
@RequiredArgsConstructor
public class CandidatePortalController {

    private final SecurityService securityService;
    private final CandidateRepository candidateRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final InterviewRoundRepository roundRepository;
    private final RoundAssessmentRepository assessmentRepository;
    private final AssessmentSubmissionRepository submissionRepository;
    private final EvaluationResultRepository evaluationResultRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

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
            for (InterviewRound r : rounds) {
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
            result.add(item);
        }
        return ResponseEntity.ok(result);
    }

    @GetMapping("/drives")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<PublicDriveResponse>> getOpenDrives() {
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
