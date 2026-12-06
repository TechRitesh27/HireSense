package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.dto.ResumeExtractionResult;
import com.p99softtraining.hiresense.dto.response.CandidateProfileResponse;
import com.p99softtraining.hiresense.dto.response.CandidateProjectResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateProfile;
import com.p99softtraining.hiresense.entity.CandidateProject;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.enums.ProfileStatus;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.exception.ResumeTextExtractionException;
import com.p99softtraining.hiresense.exception.UnsupportedResumeFormatException;
import com.p99softtraining.hiresense.repository.CandidateProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.service.AiResumeExtractor;
import com.p99softtraining.hiresense.service.ResumeDownloader;
import com.p99softtraining.hiresense.service.ResumeIntelligenceService;
import com.p99softtraining.hiresense.service.ResumeTextExtractor;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ResumeIntelligenceServiceImpl implements ResumeIntelligenceService {

    private final CandidateRepository candidateRepository;
    private final CandidateProfileRepository profileRepository;
    private final SecurityService securityService;
    private final List<ResumeDownloader> resumeDownloaders;
    private final List<ResumeTextExtractor> resumeTextExtractors;
    private final AiResumeExtractor aiResumeExtractor;

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.CANDIDATE_PROFILE, key = "#candidateId")
    public CandidateProfileResponse parseResume(UUID candidateId) {
        Company company = securityService.getCurrentUserCompany();
        Candidate candidate = resolveCompanyCandidate(candidateId, company.getId());
        return parseCandidateInternal(candidate);
    }

    @Override
    @Async
    @Transactional
    @CacheEvict(value = CacheConfig.CANDIDATE_PROFILE, key = "#candidateId")
    public void parseResumeAsync(UUID candidateId) {
        parseResumeInternal(candidateId);
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.CANDIDATE_PROFILE, key = "#candidateId")
    public void parseResumeInternal(UUID candidateId) {
        try {
            Candidate candidate = candidateRepository.findById(candidateId).orElse(null);
            if (candidate == null || candidate.getResumeUrl() == null || candidate.getResumeUrl().isBlank()) {
                return;
            }
            parseCandidateInternal(candidate);
        } catch (Exception ex) {
            log.warn("Background resume parsing failed for candidate {}: {}", candidateId, ex.getMessage());
        }
    }

    private CandidateProfileResponse parseCandidateInternal(Candidate candidate) {
        UUID candidateId = candidate.getId();

        // Step 1: Validate resume URL
        String resumeUrl = candidate.getResumeUrl();
        if (resumeUrl == null || resumeUrl.isBlank()) {
            throw new IllegalArgumentException("Candidate resume URL is blank");
        }

        try {
            // Step 2: Select downloader (Strategy pattern)
            ResumeDownloader downloader = resumeDownloaders.stream()
                    .filter(d -> d.supports(resumeUrl))
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException(
                            "No supported downloader found for URL: " + resumeUrl));

            // Step 3: Download resume bytes
            byte[] bytes = downloader.download(resumeUrl);

            // Step 4: Select text extractor (Strategy pattern)
            ResumeTextExtractor extractor = resumeTextExtractors.stream()
                    .filter(e -> e.supports(bytes))
                    .findFirst()
                    .orElseThrow(() -> new UnsupportedResumeFormatException(
                            "Unsupported resume format for URL: " + resumeUrl));

            // Step 5: Extract text
            String text = extractor.extract(bytes);

            // Step 6: Validate extracted text length
            if (text.strip().length() < 50) {
                throw new ResumeTextExtractionException(
                        "Extracted text is too short (< 50 characters) for URL: " + resumeUrl);
            }

            // Step 7: AI extraction
            ResumeExtractionResult result = aiResumeExtractor.extract(text);

            // Step 8: Delete existing profile
            profileRepository.findByCandidateId(candidateId).ifPresent(p -> {
                profileRepository.delete(p);
                profileRepository.flush(); // Prevent unique constraint violation
            });

            // Step 9: Build CandidateProfile
            CandidateProfile profile = new CandidateProfile();
            profile.setCandidate(candidate);

            String primarySkillsStr = result.primarySkills() == null
                    ? ""
                    : String.join(", ", result.primarySkills());
            if (primarySkillsStr.length() > 2000) {
                primarySkillsStr = primarySkillsStr.substring(0, 1997) + "...";
            }
            profile.setPrimarySkills(primarySkillsStr);

            String secondarySkillsStr = result.secondarySkills() == null
                    ? ""
                    : String.join(", ", result.secondarySkills());
            if (secondarySkillsStr.length() > 2000) {
                secondarySkillsStr = secondarySkillsStr.substring(0, 1997) + "...";
            }
            profile.setSecondarySkills(secondarySkillsStr);

            // Compute deterministic JD Match Score if drive has requiredSkills
            computeJdMatch(profile, candidate.getHiringDrive().getRequiredSkills(),
                    result.primarySkills(), result.secondarySkills());

            profile.setStatus(ProfileStatus.PARSED);
            profile.setParsedAt(LocalDateTime.now());

            // Step 10: Build CandidateProject list
            List<CandidateProject> projects = result.projects().stream()
                    .map(p -> {
                        CandidateProject project = new CandidateProject();
                        project.setCandidateProfile(profile);
                        
                        String name = p.name() != null ? p.name() : "Unnamed Project";
                        project.setProjectName(name.length() > 255 ? name.substring(0, 255) : name);
                        
                        String techStack = p.techStack() != null ? String.join(", ", p.techStack()) : "";
                        project.setTechStack(techStack.length() > 1000 ? techStack.substring(0, 1000) : techStack);
                        
                        String desc = p.description() != null ? p.description() : "";
                        project.setDescription(desc.length() > 2000 ? desc.substring(0, 2000) : desc);
                        
                        return project;
                    })
                    .collect(Collectors.toList());
            profile.setProjects(projects);

            // Step 11: Persist and return
            CandidateProfile saved = profileRepository.save(profile);
            return toResponse(saved);

        } catch (Exception ex) {
            // On any pipeline failure: persist a FAILED profile, then rethrow
            try {
                profileRepository.findByCandidateId(candidateId).ifPresent(p -> {
                    profileRepository.delete(p);
                    profileRepository.flush(); // Ensure old profile is deleted immediately
                });
                CandidateProfile failed = new CandidateProfile();
                failed.setCandidate(candidate);
                failed.setStatus(ProfileStatus.FAILED);
                failed.setParsedAt(LocalDateTime.now());
                failed.setProjects(List.of());
                profileRepository.save(failed);
            } catch (Exception saveEx) {
                // Suppress save failure — original exception is more important
            }
            throw ex;
        }
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.CANDIDATE_PROFILE, key = "#candidateId")
    public CandidateProfileResponse getProfile(UUID candidateId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyCandidate(candidateId, company.getId());

        CandidateProfile profile = profileRepository.findByCandidateId(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No profile found for candidate. Trigger parse-resume first."));
        return toResponse(profile);
    }

    private Candidate resolveCompanyCandidate(UUID candidateId, UUID companyId) {
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!candidate.getHiringDrive().getCompany().getId().equals(companyId)) {
            throw new ResourceNotFoundException("Candidate not found");
        }
        return candidate;
    }

    private CandidateProfileResponse toResponse(CandidateProfile profile) {
        List<String> primarySkills = profile.getPrimarySkills() == null || profile.getPrimarySkills().isBlank()
                ? List.of()
                : Arrays.stream(profile.getPrimarySkills().split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .toList();

        List<String> secondarySkills = splitCsv(profile.getSecondarySkills());
        List<String> matchedSkills = splitCsv(profile.getMatchedSkills());
        List<String> missingSkills = splitCsv(profile.getMissingSkills());

        List<CandidateProjectResponse> projects = profile.getProjects() == null
                ? List.of()
                : profile.getProjects().stream()
                        .map(p -> CandidateProjectResponse.builder()
                                .id(p.getId())
                                .projectName(p.getProjectName())
                                .techStack(p.getTechStack())
                                .description(p.getDescription())
                                .build())
                        .toList();

        return CandidateProfileResponse.builder()
                .id(profile.getId())
                .candidateId(profile.getCandidate().getId())
                .candidateFullName(profile.getCandidate().getFullName())
                .primarySkills(primarySkills)
                .secondarySkills(secondarySkills)
                .jdMatchScore(profile.getJdMatchScore())
                .matchedSkills(matchedSkills)
                .missingSkills(missingSkills)
                .projects(projects)
                .status(profile.getStatus())
                .parsedAt(profile.getParsedAt())
                .build();
    }

    private List<String> splitCsv(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    private void computeJdMatch(
            CandidateProfile profile,
            String requiredSkillsCsv,
            List<String> primarySkills,
            List<String> secondarySkills
    ) {
        List<String> required = splitCsv(requiredSkillsCsv);
        if (required.isEmpty()) {
            return;
        }
        java.util.Set<String> candidateSkillsLower = new java.util.HashSet<>();
        if (primarySkills != null) primarySkills.forEach(s -> candidateSkillsLower.add(s.trim().toLowerCase()));
        if (secondarySkills != null) secondarySkills.forEach(s -> candidateSkillsLower.add(s.trim().toLowerCase()));

        List<String> matched = new java.util.ArrayList<>();
        List<String> missing = new java.util.ArrayList<>();
        for (String req : required) {
            String reqLower = req.toLowerCase();
            boolean found = candidateSkillsLower.stream()
                    .anyMatch(cs -> cs.equals(reqLower) || cs.contains(reqLower) || reqLower.contains(cs));
            if (found) matched.add(req);
            else missing.add(req);
        }
        int score = (int) Math.round((matched.size() * 100.0) / required.size());
        profile.setJdMatchScore(score);
        profile.setMatchedSkills(truncate(String.join(", ", matched), 2000));
        profile.setMissingSkills(truncate(String.join(", ", missing), 2000));
    }

    private String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max - 3) + "..." : s;
    }
}
