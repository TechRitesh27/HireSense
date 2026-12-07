package com.p99softtraining.hiresense.mapper;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.EducationEntry;
import com.p99softtraining.hiresense.dto.ExperienceEntry;
import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class CandidateMapper {

    private final ObjectMapper objectMapper = new ObjectMapper();

    public CandidateResponse toResponse(Candidate candidate) {
        if (candidate == null) {
            return null;
        }

        HiringDrive hiringDrive = candidate.getHiringDrive();
        Map<String, String> customResponses = null;
        if (candidate.getCustomResponsesJson() != null && !candidate.getCustomResponsesJson().isBlank()) {
            try {
                customResponses = objectMapper.readValue(
                        candidate.getCustomResponsesJson(), new TypeReference<Map<String, String>>() {});
            } catch (Exception ignored) {
            }
        }

        return CandidateResponse.builder()
                .id(candidate.getId())
                .hiringDriveId(hiringDrive != null ? hiringDrive.getId() : null)
                .hiringDriveTitle(hiringDrive != null ? hiringDrive.getTitle() : null)
                .fullName(candidate.getFullName())
                .email(candidate.getEmail())
                .phone(candidate.getPhone())
                .collegeName(candidate.getCollegeName())
                .degree(candidate.getDegree())
                .branch(candidate.getBranch())
                .graduationYear(candidate.getGraduationYear())
                .experienceType(candidate.getExperienceType())
                .experienceYears(candidate.getExperienceYears())
                .currentCompany(candidate.getCurrentCompany())
                .currentRole(candidate.getCurrentRole())
                .customResponses(customResponses)
                .educations(readJsonList(candidate.getEducationJson(), new TypeReference<List<EducationEntry>>() {}))
                .experiences(readJsonList(candidate.getExperienceJson(), new TypeReference<List<ExperienceEntry>>() {}))
                .resumeUrl(candidate.getResumeUrl())
                .status(candidate.getStatus())
                .decisionNotes(candidate.getDecisionNotes())
                .currentRoundId(candidate.getCurrentRound() != null ? candidate.getCurrentRound().getId() : null)
                .currentRoundName(candidate.getCurrentRound() != null ? candidate.getCurrentRound().getName() : null)
                .eliminatedRoundId(candidate.getEliminatedRoundId())
                .eliminatedRoundName(candidate.getEliminatedRoundName())
                .build();
    }

    public Candidate toEntity(CreateCandidateRequest request, HiringDrive hiringDrive) {
        if (request == null) {
            return null;
        }

        Candidate candidate = new Candidate();
        candidate.setHiringDrive(hiringDrive);
        candidate.setFullName(request.getFullName());
        candidate.setEmail(request.getEmail());
        candidate.setPhone(request.getPhone());
        candidate.setCollegeName(request.getCollegeName());
        candidate.setDegree(request.getDegree());
        candidate.setBranch(request.getBranch());
        candidate.setGraduationYear(request.getGraduationYear());
        if (request.getEducations() != null && !request.getEducations().isEmpty()) {
            EducationEntry firstEdu = request.getEducations().get(0);
            if (candidate.getCollegeName() == null) candidate.setCollegeName(firstEdu.getCollegeName());
            if (candidate.getDegree() == null) candidate.setDegree(firstEdu.getDegree());
            if (candidate.getBranch() == null) candidate.setBranch(firstEdu.getBranch());
            if (candidate.getGraduationYear() == null) candidate.setGraduationYear(firstEdu.getGraduationYear());
            candidate.setEducationJson(writeJson(request.getEducations()));
        }

        candidate.setExperienceType(request.getExperienceType() != null ? request.getExperienceType() : "FRESHER");
        candidate.setExperienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0.0);
        candidate.setCurrentCompany(request.getCurrentCompany());
        candidate.setCurrentRole(request.getCurrentRole());
        if (request.getExperiences() != null && !request.getExperiences().isEmpty()) {
            ExperienceEntry firstExp = request.getExperiences().get(0);
            if (candidate.getCurrentCompany() == null) candidate.setCurrentCompany(firstExp.getCompany());
            if (candidate.getCurrentRole() == null) candidate.setCurrentRole(firstExp.getJobRole());
            double totalYears = request.getExperiences().stream()
                    .mapToDouble(e -> e.getYears() != null ? e.getYears() : 0.0)
                    .sum();
            if (totalYears > 0) candidate.setExperienceYears(totalYears);
            candidate.setExperienceJson(writeJson(request.getExperiences()));
        }
        if (request.getCustomResponses() != null && !request.getCustomResponses().isEmpty()) {
            try {
                candidate.setCustomResponsesJson(objectMapper.writeValueAsString(request.getCustomResponses()));
            } catch (Exception ignored) {
            }
        }
        candidate.setResumeUrl(request.getResumeUrl());
        candidate.setStatus(CandidateStatus.IMPORTED);

        return candidate;
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return null;
        }
    }

    private <T> List<T> readJsonList(String json, TypeReference<List<T>> typeRef) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, typeRef);
        } catch (Exception e) {
            return List.of();
        }
    }
}
