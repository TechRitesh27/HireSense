package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.service.CodingProblems;
import com.p99softtraining.hiresense.service.CodingReviewService;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest;
import com.p99softtraining.hiresense.entity.AssessmentSubmission;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.entity.RoundAssessment;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.AssessmentSubmissionRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import com.p99softtraining.hiresense.repository.RoundAssessmentRepository;
import com.p99softtraining.hiresense.service.AiAssessmentGenerator;
import com.p99softtraining.hiresense.service.SecurityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring-drives/{hiringDriveId}/rounds/{roundId}/assessment")
@RequiredArgsConstructor
public class AssessmentController {

    private final RoundAssessmentRepository assessmentRepository;
    private final AssessmentSubmissionRepository submissionRepository;
    private final InterviewRoundRepository roundRepository;
    private final SecurityService securityService;
    private final CodingReviewService reviews;
    private final AiAssessmentGenerator aiAssessmentGenerator;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @PostMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<Map<String, Object>> saveAssessment(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @Valid @RequestBody SaveAssessmentRequest request
    ) throws Exception {
        InterviewRound round = resolveCompanyRound(hiringDriveId, roundId);

        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElseGet(() -> {
                    RoundAssessment a = new RoundAssessment();
                    a.setInterviewRound(round);
                    return a;
                });

        CodingProblems.validate(CodingReviewService.problems(request));
        assessment.setTitle(request.getTitle());
        assessment.setDurationMinutes(request.getDurationMinutes() != null ? request.getDurationMinutes() : 30);
        java.util.Map<String, Object> jsonPayload = new java.util.LinkedHashMap<>();
        jsonPayload.put("mcqs", request.getMcqs() != null ? request.getMcqs() : java.util.List.of());
        jsonPayload.put("codingChallenge", request.getCodingChallenge() != null ? request.getCodingChallenge() : Map.of());
        jsonPayload.put("codingChallenges", request.getCodingChallenges() != null ? request.getCodingChallenges() : java.util.List.of());
        assessment.setQuestionsJson(objectMapper.writeValueAsString(jsonPayload));

        RoundAssessment saved = assessmentRepository.save(assessment);
        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "durationMinutes", saved.getDurationMinutes()
        ));
    }

    @GetMapping
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<SaveAssessmentRequest> getAssessment(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId
    ) throws Exception {
        resolveCompanyRound(hiringDriveId, roundId);
        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("No assessment configured for this round"));

        SaveAssessmentRequest dto = objectMapper.readValue(assessment.getQuestionsJson(), SaveAssessmentRequest.class);
        dto.setTitle(assessment.getTitle());
        dto.setDurationMinutes(assessment.getDurationMinutes());
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/generate")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<SaveAssessmentRequest> generateAssessment(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId,
            @RequestBody Map<String, Object> payload
    ) {
        resolveCompanyRound(hiringDriveId, roundId);
        String topics = payload.getOrDefault("topics", "OOP, DSA, OS, DBMS, Networking").toString();
        String difficulty = payload.getOrDefault("difficulty", "MEDIUM").toString();
        int mcqCount = payload.get("mcqCount") != null ? ((Number) payload.get("mcqCount")).intValue() : 5;
        boolean includeCoding = Boolean.TRUE.equals(payload.get("includeCoding"));
        int codingCount = payload.get("codingCount") != null
                ? ((Number) payload.get("codingCount")).intValue()
                : (includeCoding ? 1 : 0);
        String codingLanguage = payload.getOrDefault("codingLanguage", "java").toString();

        return ResponseEntity.ok(
                aiAssessmentGenerator.generate(topics, difficulty, mcqCount, includeCoding, codingCount, codingLanguage)
        );
    }

    @GetMapping("/submissions")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getSubmissions(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID roundId
    ) {
        resolveCompanyRound(hiringDriveId, roundId);
        RoundAssessment assessment = assessmentRepository.findByInterviewRoundId(roundId)
                .orElse(null);
        if (assessment == null) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> list = submissionRepository.findByRoundAssessmentId(assessment.getId())
                .stream()
                .map(s -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("submissionId", s.getId());
                    m.put("candidateId", s.getCandidate().getId());
                    m.put("fullName", s.getCandidate().getFullName());
                    m.put("email", s.getCandidate().getEmail());
                    m.put("mcqScore", s.getMcqScore());
                    m.put("codingLanguage", s.getCodingLanguage());
                    m.put("reviewable",s.getCodingSnapshot() != null);
                    if (s.getCodingSnapshot() == null) m.put("codeSubmission", s.getCodeSubmission());
                    m.put("submittedAt", s.getSubmittedAt());
                    return m;
                })
                .toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/submissions/{submissionId}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public CodingReviewService.Snapshot inspect(@PathVariable UUID hiringDriveId,@PathVariable UUID roundId,
                                                @PathVariable UUID submissionId) throws Exception {
        resolveCompanyRound(hiringDriveId,roundId);
        var submission = submissionRepository.findById(submissionId)
                .filter(s -> s.getRoundAssessment().getInterviewRound().getId().equals(roundId))
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found."));
        if (submission.getCodingSnapshot() == null)
            throw new ResourceNotFoundException("This older submission has no saved test details.");
        return objectMapper.readValue(submission.getCodingSnapshot(),CodingReviewService.Snapshot.class);
    }

    @PostMapping("/submissions/{submissionId}/review/{index}")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public CodingReviewService.Report review(@PathVariable UUID hiringDriveId,@PathVariable UUID roundId,
                    @PathVariable UUID submissionId,@PathVariable int index,
                    @RequestParam(defaultValue="false") boolean includeAi) throws Exception {
        var answers = inspect(hiringDriveId,roundId,submissionId).answers();
        if (index < 0 || index >= answers.size()) throw new IllegalArgumentException("Choose a submitted solution.");
        return reviews.review(answers.get(index),includeAi);
    }

    private InterviewRound resolveCompanyRound(UUID hiringDriveId, UUID roundId) {
        Company company = securityService.getCurrentUserCompany();
        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found"));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)
                || !round.getHiringDrive().getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Interview round not found");
        }
        return round;
    }
}
