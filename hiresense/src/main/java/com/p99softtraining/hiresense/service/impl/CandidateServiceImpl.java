package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.dto.request.UpdateCandidateDecisionRequest;
import com.p99softtraining.hiresense.dto.response.CandidateResponse;
import com.p99softtraining.hiresense.dto.response.ExcelUploadResponse;
import com.p99softtraining.hiresense.dto.response.RowErrorResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateProfile;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.mapper.CandidateMapper;
import com.p99softtraining.hiresense.parser.CandidateFileParser;
import com.p99softtraining.hiresense.parser.ParsedCandidateData;
import com.p99softtraining.hiresense.parser.ParsedRow;
import com.p99softtraining.hiresense.repository.CandidateProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.service.CandidateService;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import com.p99softtraining.hiresense.service.SecurityService;
import com.p99softtraining.hiresense.service.SpreadsheetDownloader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CandidateServiceImpl implements CandidateService {

    private final CandidateRepository candidateRepository;
    private final CandidateProfileRepository profileRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final SecurityService securityService;
    private final EmailQueueService emailQueueService;
    private final ResumeIntelligenceService resumeIntelligenceService;
    private final CandidateMapper candidateMapper;
    private final List<CandidateFileParser> fileParsers;
    private final List<SpreadsheetDownloader> spreadsheetDownloaders;

    @Override
    public CandidateResponse createCandidate(
            UUID hiringDriveId,
            CreateCandidateRequest request
    ) {

        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);

        if (candidateRepository.existsByHiringDriveIdAndEmail(
                hiringDrive.getId(),
                request.getEmail()
        )) {
            throw new ResourceAlreadyExistsException("Candidate email already exists in this hiring drive");
        }

        Candidate candidate = candidateMapper.toEntity(request, hiringDrive);
        Candidate saved = candidateRepository.save(candidate);
        if (saved.getResumeUrl() != null && !saved.getResumeUrl().isBlank()) {
            resumeIntelligenceService.parseResumeAsync(saved.getId());
        }

        return candidateMapper.toResponse(saved);
    }

    @Override
    public List<CandidateResponse> getCandidatesForHiringDrive(UUID hiringDriveId) {

        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);

        return candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDrive.getId())
                .stream()
                .map(c -> {
                    CandidateResponse base = candidateMapper.toResponse(c);
                    Integer matchScore = profileRepository.findByCandidateId(c.getId())
                            .map(CandidateProfile::getJdMatchScore)
                            .orElse(null);
                    return CandidateResponse.builder()
                            .id(base.getId())
                            .hiringDriveId(base.getHiringDriveId())
                            .hiringDriveTitle(base.getHiringDriveTitle())
                            .fullName(base.getFullName())
                            .email(base.getEmail())
                            .phone(base.getPhone())
                            .collegeName(base.getCollegeName())
                            .degree(base.getDegree())
                            .branch(base.getBranch())
                            .graduationYear(base.getGraduationYear())
                            .resumeUrl(base.getResumeUrl())
                            .status(base.getStatus())
                            .decisionNotes(base.getDecisionNotes())
                            .jdMatchScore(matchScore)
                            .build();
                })
                .toList();
    }

    @Override
    @Transactional
    public CandidateResponse updateCandidateDecision(
            UUID hiringDriveId,
            UUID candidateId,
            UpdateCandidateDecisionRequest request
    ) {
        HiringDrive hiringDrive = getCompanyHiringDrive(hiringDriveId);
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));

        if (!candidate.getHiringDrive().getId().equals(hiringDrive.getId())) {
            throw new ResourceNotFoundException("Candidate not found");
        }

        CandidateStatus targetStatus = request.getStatus();
        if (targetStatus != CandidateStatus.SELECTED
                && targetStatus != CandidateStatus.REJECTED
                && targetStatus != CandidateStatus.INTERVIEW_COMPLETED) {
            throw new IllegalArgumentException(
                    "Decision status must be SELECTED, REJECTED, or INTERVIEW_COMPLETED");
        }

        candidate.setStatus(targetStatus);
        candidate.setDecisionNotes(request.getDecisionNotes());
        Candidate saved = candidateRepository.save(candidate);

        if (request.isSendEmail() && (targetStatus == CandidateStatus.SELECTED || targetStatus == CandidateStatus.REJECTED)) {
            emailQueueService.enqueueCandidateDecisionEmail(saved, targetStatus, request.getDecisionNotes());
        }

        return candidateMapper.toResponse(saved);
    }

    private HiringDrive getCompanyHiringDrive(UUID hiringDriveId) {

        Company company = securityService.getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        return hiringDrive;
    }

    @Override
    public ExcelUploadResponse uploadCandidatesFromExcel(
            UUID hiringDriveId,
            MultipartFile file
    ) {

        CandidateFileParser parser = fileParsers.stream()
                .filter(p -> p.supports(file.getContentType(), file.getOriginalFilename()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported file type. Please upload an Excel file."));

        ParsedCandidateData parsedData;
        try {
            parsedData = parser.parse(file);
        } catch (Exception e) {
            throw new RuntimeException("Failed to process Excel file", e);
        }

        return processParsedData(hiringDriveId, parsedData);
    }

    @Override
    public ExcelUploadResponse importCandidatesFromUrl(
            UUID hiringDriveId,
            String url
    ) {

        SpreadsheetDownloader downloader = spreadsheetDownloaders.stream()
                .filter(d -> d.supports(url))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported URL format. Please provide a valid HTTP/HTTPS spreadsheet link."));

        CandidateFileParser parser = fileParsers.stream()
                .filter(p -> p.supports("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", url))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("No suitable spreadsheet parser found for this import."));

        ParsedCandidateData parsedData;
        try (java.io.InputStream inputStream = downloader.download(url)) {
            parsedData = parser.parse(inputStream);
        } catch (Exception e) {
            throw new RuntimeException("Failed to download or parse spreadsheet from URL: " + e.getMessage(), e);
        }

        return processParsedData(hiringDriveId, parsedData);
    }

    private ExcelUploadResponse processParsedData(UUID hiringDriveId, ParsedCandidateData parsedData) {
        if (!parsedData.getMissingColumns().isEmpty()) {
            return ExcelUploadResponse.builder()
                    .totalRows(0)
                    .successCount(0)
                    .failedCount(0)
                    .missingColumns(parsedData.getMissingColumns())
                    .errors(List.of())
                    .build();
        }

        int successCount = 0;
        int failedCount = 0;
        List<RowErrorResponse> errors = new ArrayList<>();

        for (ParsedRow row : parsedData.getRows()) {
            if (row.getErrorMessage() != null) {
                failedCount++;
                errors.add(new RowErrorResponse(row.getRowNumber(), row.getErrorMessage()));
                continue;
            }

            try {
                createCandidate(hiringDriveId, row.getRequest());
                successCount++;
            } catch (Exception e) {
                failedCount++;
                errors.add(new RowErrorResponse(row.getRowNumber(), e.getMessage()));
            }
        }

        return ExcelUploadResponse.builder()
                .totalRows(parsedData.getTotalRows())
                .successCount(successCount)
                .failedCount(failedCount)
                .missingColumns(parsedData.getMissingColumns())
                .errors(errors)
                .build();
    }
}
