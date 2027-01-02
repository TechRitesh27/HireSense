package com.p99softtraining.hiresense.service.impl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.service.DirectoryService;
import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.dto.CustomFormField;
import com.p99softtraining.hiresense.dto.request.CreateHiringDriveRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDrivePostRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDriveStatusRequest;
import com.p99softtraining.hiresense.dto.response.DriveOperationsResponse;
import com.p99softtraining.hiresense.dto.response.HiringDriveResponse;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.CreditTransaction;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.InterviewSession;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.CreditTransactionType;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.CompanyRepository;
import com.p99softtraining.hiresense.repository.CreditTransactionRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewSessionRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.service.HiringDriveService;
import com.p99softtraining.hiresense.service.SkillSuggestionSupport;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class HiringDriveServiceImpl implements HiringDriveService {

    private final HiringDriveRepository hiringDriveRepository;
    private final CompanyRepository companyRepository;
    private final CreditTransactionRepository creditTransactionRepository;
    private final UserRepository userRepository;
    private final CandidateRepository candidateRepository;
    private final DirectoryService directory;
    private final InterviewSessionRepository sessionRepository;
    private final ChatClient chatClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.HIRING_DRIVES, allEntries = true)
    public HiringDriveResponse createHiringDrive(CreateHiringDriveRequest request) {

        Company company = getCurrentUserCompany();
        validateDateRange(request);

        int currentBalance = company.getCreditBalance() != null ? company.getCreditBalance() : 0;
        if (currentBalance < 1) {
            throw new IllegalStateException(
                    "Insufficient hiring drive credits (balance: 0). Please purchase a subscription pack in Billing & Analytics.");
        }

        HiringDrive hiringDrive = new HiringDrive();
        hiringDrive.setCompany(company);
        hiringDrive.setTitle(request.getTitle());
        hiringDrive.setDescription(request.getDescription());
        hiringDrive.setJobDescription(request.getJobDescription());
        hiringDrive.setRequiredSkills(request.getRequiredSkills());
        hiringDrive.setPublicSlug(generateSlug(request.getTitle()));
        hiringDrive.setPublishedToBoard(request.isPublishedToBoard());
        hiringDrive.setPostTitle(
                request.getPostTitle() != null && !request.getPostTitle().isBlank()
                        ? request.getPostTitle()
                        : request.getTitle());
        hiringDrive.setPostSummary(request.getPostSummary());
        hiringDrive.setLocation(request.getLocation());
        hiringDrive.setEmploymentType(request.getEmploymentType());
        hiringDrive.setExperienceRange(request.getExperienceRange());
        hiringDrive.setSalaryRange(request.getSalaryRange());
        hiringDrive.setKeyResponsibilities(request.getKeyResponsibilities());
        hiringDrive.setQualifications(request.getQualifications());
        hiringDrive.setOtherDetails(request.getOtherDetails());
        hiringDrive.setCustomFieldsJson(serializeCustomFields(request.getCustomFields()));
        hiringDrive.setStatus(HiringDriveStatus.DRAFT);
        hiringDrive.setStartDate(request.getStartDate());
        hiringDrive.setEndDate(request.getEndDate());

        HiringDrive savedDrive = hiringDriveRepository.save(hiringDrive);

        // Deduct 1 credit and record ledger transaction
        int newBalance = currentBalance - 1;
        company.setCreditBalance(newBalance);
        companyRepository.save(company);

        CreditTransaction tx = new CreditTransaction();
        tx.setCompany(company);
        tx.setType(CreditTransactionType.DRIVE_DEBIT);
        tx.setCreditsDelta(-1);
        tx.setBalanceAfter(newBalance);
        tx.setDescription("Created hiring drive: " + savedDrive.getTitle());
        tx.setHiringDriveId(savedDrive.getId());
        creditTransactionRepository.save(tx);

        return mapHiringDrive(savedDrive);
    }

    @Override
    @Transactional(readOnly = true)
    public DirectoryService.Page<HiringDriveResponse> searchDrives(DirectoryService.Search search, HiringDriveStatus status, UUID id) {
        return directory.drives(search, status, id).map(this::mapHiringDrive);
    }

    @Override
    @Cacheable(value = CacheConfig.HIRING_DRIVES, key = "#root.methodName + '_' + T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName()")
    public List<HiringDriveResponse> getHiringDrivesForCurrentCompany() {

        Company company = getCurrentUserCompany();

        return hiringDriveRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId())
                .stream()
                .map(this::mapHiringDrive)
                .toList();
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.HIRING_DRIVES, allEntries = true)
    public HiringDriveResponse updateStatus(UUID hiringDriveId, UpdateHiringDriveStatusRequest request) {

        Company company = getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        hiringDrive.setStatus(request.getStatus());
        if (request.getStatus() == com.p99softtraining.hiresense.enums.HiringDriveStatus.COMPLETED
                || request.getStatus() == com.p99softtraining.hiresense.enums.HiringDriveStatus.CANCELLED) {
            hiringDrive.setAcceptingApplications(false);
        }
        return mapHiringDrive(hiringDriveRepository.save(hiringDrive));
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.HIRING_DRIVES, allEntries = true)
    public HiringDriveResponse updateAcceptingApplications(UUID hiringDriveId, boolean accepting) {
        Company company = getCurrentUserCompany();
        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }
        hiringDrive.setAcceptingApplications(accepting);
        return mapHiringDrive(hiringDriveRepository.save(hiringDrive));
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.HIRING_DRIVES, allEntries = true)
    public HiringDriveResponse updatePost(UUID hiringDriveId, UpdateHiringDrivePostRequest request) {
        Company company = getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        hiringDrive.setPublishedToBoard(request.isPublishedToBoard());
        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            hiringDrive.setTitle(request.getTitle().trim());
        }
        if (request.getDescription() != null) {
            hiringDrive.setDescription(request.getDescription());
        }
        if (request.getJobDescription() != null) {
            hiringDrive.setJobDescription(request.getJobDescription());
        }
        if (request.getRequiredSkills() != null) {
            hiringDrive.setRequiredSkills(request.getRequiredSkills());
        }
        if (request.getPostTitle() != null && !request.getPostTitle().isBlank()) {
            hiringDrive.setPostTitle(request.getPostTitle().trim());
        } else if (hiringDrive.getPostTitle() == null || hiringDrive.getPostTitle().isBlank()) {
            hiringDrive.setPostTitle(hiringDrive.getTitle());
        }
        hiringDrive.setPostSummary(request.getPostSummary());
        hiringDrive.setLocation(request.getLocation());
        hiringDrive.setEmploymentType(request.getEmploymentType());
        hiringDrive.setExperienceRange(request.getExperienceRange());
        hiringDrive.setSalaryRange(request.getSalaryRange());
        hiringDrive.setKeyResponsibilities(request.getKeyResponsibilities());
        hiringDrive.setQualifications(request.getQualifications());
        hiringDrive.setOtherDetails(request.getOtherDetails());
        if (request.getCustomFields() != null) {
            hiringDrive.setCustomFieldsJson(serializeCustomFields(request.getCustomFields()));
        }

        return mapHiringDrive(hiringDriveRepository.save(hiringDrive));
    }

    @Override
    @Transactional(readOnly = true)
    public DriveOperationsResponse getDriveOperations(UUID hiringDriveId) {
        Company company = getCurrentUserCompany();

        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        List<Candidate> candidates = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId);
        List<InterviewSession> sessions = sessionRepository.findByInterviewRound_HiringDriveId(hiringDriveId);

        int imported = 0, assigned = 0, inProgress = 0, completed = 0, selected = 0, rejected = 0;
        List<DriveOperationsResponse.CandidateSummary> unassigned = new ArrayList<>();

        for (Candidate c : candidates) {
            switch (c.getStatus()) {
                case IMPORTED -> {
                    imported++;
                    unassigned.add(DriveOperationsResponse.CandidateSummary.builder()
                            .candidateId(c.getId())
                            .fullName(c.getFullName())
                            .email(c.getEmail())
                            .build());
                }
                case ASSIGNED -> assigned++;
                case INTERVIEW_IN_PROGRESS -> inProgress++;
                case INTERVIEW_COMPLETED -> completed++;
                case SELECTED -> selected++;
                case REJECTED -> rejected++;
            }
        }

        int pendingSessionsCount = 0, inProgressSessionsCount = 0, completedSessionsCount = 0;
        List<DriveOperationsResponse.PendingSessionItem> pendingItems = new ArrayList<>();
        Map<UUID, List<InterviewSession>> sessionsByInterviewer = new LinkedHashMap<>();

        for (InterviewSession s : sessions) {
            sessionsByInterviewer.computeIfAbsent(s.getInterviewer().getId(), k -> new ArrayList<>()).add(s);
            if (s.getStatus() == SessionStatus.PENDING) {
                pendingSessionsCount++;
                pendingItems.add(buildPendingItem(s));
            } else if (s.getStatus() == SessionStatus.IN_PROGRESS) {
                inProgressSessionsCount++;
                pendingItems.add(buildPendingItem(s));
            } else if (s.getStatus() == SessionStatus.COMPLETED) {
                completedSessionsCount++;
            }
        }

        List<DriveOperationsResponse.InterviewerWorkloadItem> workloads = sessionsByInterviewer.values().stream()
                .map(list -> {
                    User iv = list.get(0).getInterviewer();
                    int p = 0, ip = 0, comp = 0;
                    double scoreSum = 0.0;
                    int scoredCount = 0;
                    for (InterviewSession s : list) {
                        if (s.getStatus() == SessionStatus.PENDING) p++;
                        else if (s.getStatus() == SessionStatus.IN_PROGRESS) ip++;
                        else if (s.getStatus() == SessionStatus.COMPLETED) {
                            comp++;
                            if (s.getSessionScore() != null) {
                                scoreSum += s.getSessionScore();
                                scoredCount++;
                            }
                        }
                    }
                    Double avgScore = scoredCount > 0
                            ? Math.round((scoreSum / scoredCount) * 100.0) / 100.0
                            : null;
                    return DriveOperationsResponse.InterviewerWorkloadItem.builder()
                            .interviewerId(iv.getId())
                            .interviewerName(iv.getFullName())
                            .interviewerEmail(iv.getEmail())
                            .totalSessions(list.size())
                            .pendingCount(p)
                            .inProgressCount(ip)
                            .completedCount(comp)
                            .averageScoreGiven(avgScore)
                            .build();
                })
                .sorted(Comparator.comparingInt(DriveOperationsResponse.InterviewerWorkloadItem::getTotalSessions).reversed())
                .toList();

        return DriveOperationsResponse.builder()
                .hiringDriveId(hiringDrive.getId())
                .hiringDriveTitle(hiringDrive.getTitle())
                .totalCandidates(candidates.size())
                .importedCount(imported)
                .assignedCount(assigned)
                .inProgressCount(inProgress)
                .completedCount(completed)
                .selectedCount(selected)
                .rejectedCount(rejected)
                .totalSessions(sessions.size())
                .pendingSessionsCount(pendingSessionsCount)
                .inProgressSessionsCount(inProgressSessionsCount)
                .completedSessionsCount(completedSessionsCount)
                .unassignedCandidates(unassigned)
                .pendingSessions(pendingItems)
                .interviewerWorkloads(workloads)
                .build();
    }

    private DriveOperationsResponse.PendingSessionItem buildPendingItem(InterviewSession s) {
        return DriveOperationsResponse.PendingSessionItem.builder()
                .sessionId(s.getId())
                .candidateId(s.getCandidate().getId())
                .candidateName(s.getCandidate().getFullName())
                .roundName(s.getInterviewRound().getName())
                .interviewerName(s.getInterviewer().getFullName())
                .status(s.getStatus())
                .build();
    }

    private void validateDateRange(CreateHiringDriveRequest request) {

        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new IllegalArgumentException("End date must be on or after start date");
        }
    }

    private Company getCurrentUserCompany() {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found"));

        if (user.getCompany() == null) {
            throw new IllegalArgumentException("Current user is not assigned to a company");
        }

        return user.getCompany();
    }

    private HiringDriveResponse mapHiringDrive(HiringDrive hiringDrive) {

        Company company = hiringDrive.getCompany();

        return HiringDriveResponse.builder()
                .id(hiringDrive.getId())
                .companyId(company.getId())
                .companyName(company.getName())
                .title(hiringDrive.getTitle())
                .description(hiringDrive.getDescription())
                .jobDescription(hiringDrive.getJobDescription())
                .requiredSkills(hiringDrive.getRequiredSkills())
                .publicSlug(hiringDrive.getPublicSlug())
                .publishedToBoard(hiringDrive.isPublishedToBoard())
                .postTitle(hiringDrive.getPostTitle())
                .postSummary(hiringDrive.getPostSummary())
                .location(hiringDrive.getLocation())
                .employmentType(hiringDrive.getEmploymentType())
                .experienceRange(hiringDrive.getExperienceRange())
                .salaryRange(hiringDrive.getSalaryRange())
                .keyResponsibilities(hiringDrive.getKeyResponsibilities())
                .qualifications(hiringDrive.getQualifications())
                .otherDetails(hiringDrive.getOtherDetails())
                .customFields(deserializeCustomFields(hiringDrive.getCustomFieldsJson()))
                .status(hiringDrive.getStatus())
                .startDate(hiringDrive.getStartDate())
                .endDate(hiringDrive.getEndDate())
                .acceptingApplications(hiringDrive.isAcceptingApplications())
                .build();
    }

    private String generateSlug(String title) {
        String base = (title == null ? "drive" : title)
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (base.length() > 40) {
            base = base.substring(0, 40);
        }
        if (base.isBlank()) {
            base = "drive";
        }
        return base + "-" + UUID.randomUUID().toString().substring(0, 6);
    }

    private String serializeCustomFields(List<CustomFormField> fields) {
        if (fields == null || fields.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(fields);
        } catch (Exception e) {
            return null;
        }
    }

    private List<CustomFormField> deserializeCustomFields(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<CustomFormField>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    public record SkillSuggestionsResult(List<String> skills) {}

    @Override
    @Transactional(readOnly = true)
    public List<String> suggestRequiredSkills(String title, String jobDescription, String query) {
        Company company = getCurrentUserCompany();
        Map<String, String> collected = new LinkedHashMap<>();

        String plainTitle = SkillSuggestionSupport.toPlainText(title);
        String plainJd = SkillSuggestionSupport.toPlainText(jobDescription);
        String safeQuery = query != null ? query.trim() : "";
        String qLower = safeQuery.toLowerCase();

        if (!safeQuery.isEmpty()) {
            // Fast, deterministic manual skill search — never call the LLM per keystroke
            // and never dump unrelated skills from past drives.
            for (String s : SkillSuggestionSupport.searchTaxonomy(safeQuery, 15)) {
                addCleanSkill(collected, s);
            }

            // Include matching skills from the company's existing drives (only those matching query)
            for (HiringDrive drive : hiringDriveRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId())) {
                if (drive.getRequiredSkills() != null && !drive.getRequiredSkills().isBlank()) {
                    for (String token : drive.getRequiredSkills().split(",")) {
                        String clean = SkillSuggestionSupport.cleanSkill(token);
                        if (clean != null && clean.toLowerCase().contains(qLower)) {
                            collected.putIfAbsent(clean.toLowerCase(), clean);
                        }
                    }
                }
            }

            // Optional ESCO public taxonomy lookup when built-in + company history return few results
            if (safeQuery.length() >= 2 && collected.size() < 10) {
                fetchEscoSuggestions(safeQuery, qLower, collected);
            }

            return collected.values().stream()
                    .filter(s -> s.toLowerCase().contains(qLower))
                    .limit(15)
                    .toList();
        }

        // Empty query = "Suggest Skills from JD": extract skills strictly relevant to THIS role & JD.
        if (plainTitle.isEmpty() && plainJd.isEmpty()) {
            return List.of();
        }

        // 1. Deterministic JD & Title extraction first (fast, zero hallucination, works even without LLM key)
        List<String> extracted = SkillSuggestionSupport.extractFromJobText(plainTitle, plainJd, 12);

        // 2. AI extraction from Role Title & plain Job Description (enriches with domain/role skills)
        try {
            String prompt = String.format(
                    "Extract 6 to 12 concise, industry-standard required skill tags (1 to 3 words each, no parentheses, no 'etc') " +
                    "that are explicitly mentioned or directly essential for this specific job posting. " +
                    "Do NOT invent unrelated programming languages (e.g. do not suggest C++, Python, or HTML unless the role/JD calls for them). " +
                    "Role Title: [%s]. Job Description: [%s]. " +
                    "Return JSON only: {\"skills\": [\"Skill1\", \"Skill2\", ...]}",
                    plainTitle,
                    plainJd.length() > 3000 ? plainJd.substring(0, 3000) : plainJd
            );
            SkillSuggestionsResult aiRes = chatClient.prompt()
                    .system("You are an expert technical & HR recruiter. Extract only skills relevant to the provided role and job description. Return valid JSON only.")
                    .user(prompt)
                    .call()
                    .entity(SkillSuggestionsResult.class);
            if (aiRes != null && aiRes.skills() != null) {
                for (String s : aiRes.skills()) {
                    addCleanSkill(collected, s);
                }
            }
        } catch (Exception ex) {
            log.debug("AI skill suggestion unavailable ({}); using deterministic JD extraction.", ex.getMessage());
        }

        // Always include deterministic skills explicitly found in the JD/Title so real mentions are never missed.
        for (String s : extracted) {
            addCleanSkill(collected, s);
        }

        // Never blindly dump unrelated skills from previous hiring drives.
        return collected.values().stream()
                .limit(15)
                .toList();
    }

    private void fetchEscoSuggestions(String query, String qLower, Map<String, String> collected) {
        try {
            String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://ec.europa.eu/esco/api/search?type=skill&language=en&limit=10&text=" + encoded))
                    .timeout(Duration.ofSeconds(2))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200) {
                var root = objectMapper.readTree(resp.body());
                var results = root.path("_embedded").path("results");
                if (results.isArray()) {
                    for (var node : results) {
                        String clean = SkillSuggestionSupport.cleanSkill(node.path("title").asText(""));
                        if (clean != null && clean.toLowerCase().contains(qLower)) {
                            collected.putIfAbsent(clean.toLowerCase(), clean);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void addCleanSkill(Map<String, String> collected, String raw) {
        String clean = SkillSuggestionSupport.cleanSkill(raw);
        if (clean != null) {
            collected.putIfAbsent(clean.toLowerCase(), clean);
        }
    }
}
