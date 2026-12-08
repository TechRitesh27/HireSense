package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.dto.ResumeExtractionResult;
import com.p99softtraining.hiresense.dto.response.CandidateProfileResponse;
import com.p99softtraining.hiresense.dto.response.CandidateProjectResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateProfile;
import com.p99softtraining.hiresense.entity.CandidateProject;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.ProfileStatus;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.exception.ResumeTextExtractionException;
import com.p99softtraining.hiresense.exception.UnsupportedResumeFormatException;
import com.p99softtraining.hiresense.repository.CandidateProfileRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.service.AiAtsScorer;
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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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
    private final AiAtsScorer aiAtsScorer;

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

            // Compute weighted multi-factor ATS / JD Match Score
            computeJdMatch(profile, candidate, candidate.getHiringDrive(), text, result);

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

    private static final Map<String, String> SKILL_SYNONYMS = Map.ofEntries(
            Map.entry("reactjs", "react"),
            Map.entry("react.js", "react"),
            Map.entry("react js", "react"),
            Map.entry("nodejs", "node.js"),
            Map.entry("node js", "node.js"),
            Map.entry("postgres", "postgresql"),
            Map.entry("js", "javascript"),
            Map.entry("ts", "typescript"),
            Map.entry("py", "python"),
            Map.entry("springboot", "spring boot"),
            Map.entry("k8s", "kubernetes"),
            Map.entry("mongo", "mongodb"),
            Map.entry("oops", "oop"),
            Map.entry("object oriented programming", "oop"),
            Map.entry("nextjs", "next.js"),
            Map.entry("vuejs", "vue"),
            Map.entry("vue.js", "vue"),
            Map.entry("angularjs", "angular"),
            Map.entry("angular.js", "angular"),
            Map.entry("tailwindcss", "tailwind"),
            Map.entry("tailwind css", "tailwind"),
            Map.entry("cpp", "c++"),
            Map.entry("csharp", "c#"),
            Map.entry("dotnet", ".net"),
            Map.entry("amazon web services", "aws"),
            Map.entry("google cloud", "gcp"),
            Map.entry("google cloud platform", "gcp"),
            Map.entry("restful", "rest api"),
            Map.entry("restful api", "rest api"),
            Map.entry("rest", "rest api")
    );

    private static final Set<String> JD_STOP_WORDS = Set.of(
            "the", "and", "for", "with", "that", "this", "from", "are", "will", "have", "has",
            "you", "your", "our", "all", "can", "able", "work", "working", "team", "experience",
            "years", "year", "role", "position", "candidate", "must", "should", "preferred",
            "required", "skills", "knowledge", "understanding", "strong", "good", "excellent",
            "using", "build", "develop", "developing", "design", "ensure", "etc", "including",
            "plus", "about", "into", "more", "than", "well", "such", "other", "who", "what",
            "when", "where", "which", "their", "they", "them", "been", "being", "both", "each",
            "every", "high", "level", "ability", "looking", "join", "company", "not", "but",
            "passionate", "collaborate", "collaboration", "fast", "paced", "clean", "modern",
            "scalable", "maintainable", "stakeholders", "opportunity", "environment", "solutions",
            "problem", "solving", "analytical", "communication", "verbal", "written", "proven",
            "track", "record", "detail", "oriented", "self", "motivated", "flexible", "dynamic",
            "innovative", "responsible", "responsibilities", "qualifications", "requirements",
            "degree", "bachelor", "master", "equivalent", "hands", "familiarity", "proficiency"
    );

    private static final Pattern TOKEN_PATTERN = Pattern.compile("[a-zA-Z0-9+#.]{2,}");
    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)");
    private static final Pattern RESUME_EXP_PATTERN = Pattern.compile("(?i)(\\d+(?:\\.\\d+)?)\\+?\\s*(?:years?|yrs?)\\s+(?:of\\s+)?(?:experience|exp)");

    private void computeJdMatch(
            CandidateProfile profile,
            Candidate candidate,
            HiringDrive drive,
            String resumeText,
            ResumeExtractionResult result
    ) {
        if (drive == null) {
            return;
        }

        double weightedSum = 0.0;
        double activeWeight = 0.0;

        // Combine resume text with any website application form profile details
        String combinedCandidateText = String.join(" ",
                resumeText != null ? resumeText : "",
                candidate.getCurrentRole() != null ? candidate.getCurrentRole() : "",
                candidate.getCurrentCompany() != null ? candidate.getCurrentCompany() : "",
                candidate.getExperienceJson() != null ? candidate.getExperienceJson() : "",
                candidate.getDegree() != null ? candidate.getDegree() : "",
                candidate.getBranch() != null ? candidate.getBranch() : "",
                candidate.getCollegeName() != null ? candidate.getCollegeName() : "",
                candidate.getEducationJson() != null ? candidate.getEducationJson() : "",
                candidate.getCustomResponsesJson() != null ? candidate.getCustomResponsesJson() : ""
        );
        String candidateTextLower = combinedCandidateText.toLowerCase();

        // 1. Required Skills Match (45% weight)
        List<String> required = splitCsv(drive.getRequiredSkills());
        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        if (!required.isEmpty()) {
            Set<String> primaryNormalized = normalizeSkillSet(result.primarySkills());
            Set<String> secondaryNormalized = normalizeSkillSet(result.secondarySkills());

            double skillPoints = 0.0;

            for (String req : required) {
                Set<String> variants = getSkillVariants(req);
                boolean inPrimary = variants.stream().anyMatch(primaryNormalized::contains);
                boolean inSecondary = !inPrimary && variants.stream().anyMatch(secondaryNormalized::contains);
                boolean inRawText = !inPrimary && !inSecondary && matchesAnyVariantInText(variants, candidateTextLower);

                if (inPrimary) {
                    matched.add(req);
                    skillPoints += 1.0;
                } else if (inSecondary || inRawText) {
                    matched.add(req);
                    skillPoints += 0.85;
                } else {
                    missing.add(req);
                }
            }

            double skillsScore = Math.min(100.0, (skillPoints / required.size()) * 100.0);
            weightedSum += skillsScore * 0.45;
            activeWeight += 0.45;
        }

        // 2. JD, Responsibilities & Qualifications Keyword Relevance (25% weight)
        String jdCombined = String.join(" ",
                drive.getJobDescription() != null ? drive.getJobDescription() : "",
                drive.getPostSummary() != null ? drive.getPostSummary() : "",
                drive.getKeyResponsibilities() != null ? drive.getKeyResponsibilities() : "",
                drive.getQualifications() != null ? drive.getQualifications() : ""
        ).trim();

        if (!jdCombined.isEmpty()) {
            Set<String> jdKeywords = extractKeywords(jdCombined, 3);
            if (!jdKeywords.isEmpty()) {
                Set<String> candidateTokens = extractTokens(candidateTextLower);
                long matchedKeywords = jdKeywords.stream()
                        .filter(kw -> candidateTokens.contains(kw) || candidateTextLower.contains(kw))
                        .count();
                // Matching 45% of unique non-stopword JD terms represents strong JD alignment
                double jdScore = Math.min(100.0, (matchedKeywords / (jdKeywords.size() * 0.45)) * 100.0);
                weightedSum += jdScore * 0.25;
                activeWeight += 0.25;
            }
        }

        // 3. Experience Range Fit (15% weight)
        if (drive.getExperienceRange() != null && !drive.getExperienceRange().isBlank()) {
            Double inferredYears = inferCandidateExperienceYears(candidate, resumeText);
            double expScore = computeExperienceFit(drive.getExperienceRange(), inferredYears);
            weightedSum += expScore * 0.15;
            activeWeight += 0.15;
        }

        // 4. Project & Profile Depth (15% weight)
        int projectCount = result.projects() != null ? result.projects().size() : 0;
        int primaryCount = result.primarySkills() != null ? result.primarySkills().size() : 0;
        double projectPoints = Math.min(60.0, projectCount * 20.0);
        double skillDepthPoints = Math.min(40.0, primaryCount * 8.0);
        double depthScore = projectPoints + skillDepthPoints;
        weightedSum += depthScore * 0.15;
        activeWeight += 0.15;

        Integer deterministicScore = activeWeight > 0
                ? (int) Math.min(100L, Math.max(0L, Math.round(weightedSum / activeWeight)))
                : null;

        // Hybrid AI + Deterministic ATS evaluation using complete candidate profile + complete JD
        var aiEvalOpt = aiAtsScorer.evaluate(candidate, drive, resumeText, result);
        if (aiEvalOpt.isPresent()) {
            AiAtsScorer.AiAtsEvaluation aiEval = aiEvalOpt.get();
            int aiScore = Math.min(100, Math.max(0, aiEval.overallScore()));
            int finalScore = deterministicScore != null
                    ? (int) Math.round(aiScore * 0.90 + deterministicScore * 0.10)
                    : aiScore;
            profile.setJdMatchScore(Math.min(100, Math.max(0, finalScore)));

            // Merge any semantic skill matches found by AI from the required skills list
            if (!required.isEmpty() && aiEval.matchedSkills() != null && !aiEval.matchedSkills().isEmpty()) {
                Set<String> aiMatchedLower = aiEval.matchedSkills().stream()
                        .filter(s -> s != null && !s.isBlank())
                        .map(s -> s.trim().toLowerCase())
                        .collect(Collectors.toSet());
                List<String> updatedMatched = new ArrayList<>(matched);
                List<String> updatedMissing = new ArrayList<>();
                for (String miss : missing) {
                    if (aiMatchedLower.contains(miss.trim().toLowerCase())) {
                        updatedMatched.add(miss);
                    } else {
                        updatedMissing.add(miss);
                    }
                }
                matched = updatedMatched;
                missing = updatedMissing;
            }
        } else if (deterministicScore != null) {
            profile.setJdMatchScore(deterministicScore);
        }

        if (!required.isEmpty()) {
            profile.setMatchedSkills(truncate(String.join(", ", matched), 2000));
            profile.setMissingSkills(truncate(String.join(", ", missing), 2000));
        }
    }

    private Set<String> normalizeSkillSet(List<String> skills) {
        Set<String> normalized = new HashSet<>();
        if (skills == null) {
            return normalized;
        }
        for (String skill : skills) {
            if (skill != null && !skill.isBlank()) {
                String lower = skill.trim().toLowerCase();
                normalized.add(lower);
                normalized.add(SKILL_SYNONYMS.getOrDefault(lower, lower));
            }
        }
        return normalized;
    }

    private Set<String> getSkillVariants(String skill) {
        String lower = skill.trim().toLowerCase();
        String canonical = SKILL_SYNONYMS.getOrDefault(lower, lower);
        Set<String> variants = new HashSet<>();
        variants.add(lower);
        variants.add(canonical);
        for (Map.Entry<String, String> entry : SKILL_SYNONYMS.entrySet()) {
            if (entry.getValue().equals(canonical)) {
                variants.add(entry.getKey());
            }
        }
        return variants;
    }

    private boolean matchesAnyVariantInText(Set<String> variants, String textLower) {
        if (textLower.isEmpty()) {
            return false;
        }
        for (String variant : variants) {
            Pattern boundaryPattern = Pattern.compile(
                    "(?<![a-zA-Z0-9])" + Pattern.quote(variant) + "(?![a-zA-Z0-9])");
            if (boundaryPattern.matcher(textLower).find()) {
                return true;
            }
        }
        return false;
    }

    private Set<String> extractKeywords(String text, int minLength) {
        Set<String> keywords = new HashSet<>();
        Matcher matcher = TOKEN_PATTERN.matcher(text.toLowerCase());
        while (matcher.find()) {
            String token = matcher.group();
            if (token.length() >= minLength && !JD_STOP_WORDS.contains(token)) {
                keywords.add(token);
            }
        }
        return keywords;
    }

    private Set<String> extractTokens(String textLower) {
        Set<String> tokens = new HashSet<>();
        Matcher matcher = TOKEN_PATTERN.matcher(textLower);
        while (matcher.find()) {
            tokens.add(matcher.group());
        }
        return tokens;
    }

    private Double inferCandidateExperienceYears(Candidate candidate, String resumeText) {
        if (candidate != null && candidate.getExperienceYears() != null && candidate.getExperienceYears() > 0) {
            return candidate.getExperienceYears();
        }
        if (resumeText != null && !resumeText.isBlank()) {
            Matcher m = RESUME_EXP_PATTERN.matcher(resumeText);
            double maxFound = 0.0;
            while (m.find()) {
                try {
                    double val = Double.parseDouble(m.group(1));
                    if (val <= 45.0 && val > maxFound) {
                        maxFound = val;
                    }
                } catch (NumberFormatException ignored) {}
            }
            if (maxFound > 0) {
                return maxFound;
            }
        }
        return candidate != null ? candidate.getExperienceYears() : null;
    }

    private double computeExperienceFit(String experienceRange, Double candidateYears) {
        double candExp = candidateYears != null ? candidateYears : 0.0;
        String rangeLower = experienceRange.toLowerCase();
        List<Double> numbers = new ArrayList<>();
        Matcher m = NUMBER_PATTERN.matcher(rangeLower);
        while (m.find()) {
            numbers.add(Double.parseDouble(m.group(1)));
        }

        double minExp = 0.0;
        double maxExp = Double.MAX_VALUE;
        if (numbers.size() >= 2) {
            minExp = numbers.get(0);
            maxExp = numbers.get(1);
        } else if (numbers.size() == 1) {
            minExp = numbers.get(0);
            maxExp = rangeLower.contains("+") ? Double.MAX_VALUE : numbers.get(0);
        } else if (rangeLower.contains("fresher") || rangeLower.contains("entry")) {
            minExp = 0.0;
            maxExp = 1.0;
        } else {
            return 100.0;
        }

        if (candExp >= minExp && candExp <= maxExp) {
            return 100.0;
        }
        if (candExp < minExp) {
            return Math.max(0.0, 100.0 - (minExp - candExp) * 25.0);
        }
        return Math.max(50.0, 100.0 - (candExp - maxExp) * 10.0);
    }

    private String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max - 3) + "..." : s;
    }
}
