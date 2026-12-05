package com.p99softtraining.hiresense.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.entity.RoundAssessment;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import com.p99softtraining.hiresense.repository.RoundAssessmentRepository;
import com.p99softtraining.hiresense.service.SecurityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring-drives/{hiringDriveId}/rounds/{roundId}/assessment")
@RequiredArgsConstructor
public class AssessmentController {

    private final RoundAssessmentRepository assessmentRepository;
    private final InterviewRoundRepository roundRepository;
    private final SecurityService securityService;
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

        assessment.setTitle(request.getTitle());
        assessment.setDurationMinutes(request.getDurationMinutes() != null ? request.getDurationMinutes() : 30);
        assessment.setQuestionsJson(objectMapper.writeValueAsString(Map.of(
                "mcqs", request.getMcqs() != null ? request.getMcqs() : java.util.List.of(),
                "codingChallenge", request.getCodingChallenge() != null ? request.getCodingChallenge() : Map.of()
        )));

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
