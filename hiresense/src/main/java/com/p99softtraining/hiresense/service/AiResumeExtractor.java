package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.ResumeExtractionResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiResumeExtractor {

    static final String SYSTEM_PROMPT =
            "Extract skills and projects from resume text. " +
            "Return JSON with 'primarySkills' array (core/primary technical skills which match the candidate profile and seems as mostly matched to him), " +
            "'secondarySkills' array (secondary/supporting skills other than primary. Primary skills should be limited but highly related ), " +
            "and 'projects' array (each with 'name', 'techStack', 'description'). " +
            "Example: { \"primarySkills\": [...], \"secondarySkills\": [...], \"projects\": [...] }. " +
            "Do not include candidate name, email, or phone number. Also don't add any extra skills by your own.";

    private static final List<String> KNOWN_SKILLS = List.of(
            "Java", "Spring Boot", "Spring", "Hibernate", "JPA", "Python", "Django", "Flask", "FastAPI",
            "JavaScript", "TypeScript", "React", "Angular", "Vue", "Next.js", "Node.js", "Express",
            "HTML", "CSS", "Tailwind", "Material UI", "Bootstrap", "Redux",
            "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Oracle", "SQLite", "Elasticsearch",
            "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Linux", "Git", "GitHub", "GitLab",
            "CI/CD", "Jenkins", "Terraform", "Ansible", "Nginx",
            "REST", "GraphQL", "Microservices", "Kafka", "RabbitMQ", "gRPC",
            "C++", "C#", ".NET", "Go", "Rust", "Kotlin", "Swift", "PHP", "Laravel", "Ruby", "Rails",
            "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Pandas", "NumPy", "Scikit-learn",
            "Data Structures", "Algorithms", "OOP", "System Design", "JUnit", "Mockito", "Selenium", "Cypress"
    );

    private final ChatClient chatClient;

    public ResumeExtractionResult extract(String resumeText) {
        try {
            ResumeExtractionResult result = callLlm(resumeText);
            if (!isEmpty(result)) {
                return filter(result);
            }
            result = callLlm(resumeText);
            if (!isEmpty(result)) {
                return filter(result);
            }
            log.warn("LLM returned empty resume extraction; using deterministic fallback.");
        } catch (Exception ex) {
            log.warn("LLM resume extraction unavailable ({}); using deterministic fallback.", ex.getMessage());
        }
        return extractDeterministic(resumeText);
    }

    private ResumeExtractionResult callLlm(String resumeText) {
        return chatClient.prompt()
                .system(SYSTEM_PROMPT)
                .user(resumeText)
                .call()
                .entity(ResumeExtractionResult.class);
    }

    private ResumeExtractionResult extractDeterministic(String resumeText) {
        String text = resumeText == null ? "" : resumeText;
        Set<String> foundSkills = new LinkedHashSet<>();
        for (String skill : KNOWN_SKILLS) {
            String escaped = Pattern.quote(skill);
            Pattern pattern = Pattern.compile("(?i)(?<![a-zA-Z0-9])" + escaped + "(?![a-zA-Z0-9])");
            if (pattern.matcher(text).find()) {
                foundSkills.add(skill);
            }
        }

        List<String> allSkills = new ArrayList<>(foundSkills);
        int primaryCount = Math.min(6, allSkills.size());
        List<String> primarySkills = allSkills.subList(0, primaryCount);
        List<String> secondarySkills = primaryCount < allSkills.size()
                ? allSkills.subList(primaryCount, allSkills.size())
                : List.of();

        List<ResumeExtractionResult.ProjectData> projects = extractProjectsDeterministic(text, primarySkills);
        return new ResumeExtractionResult(primarySkills, secondarySkills, projects);
    }

    private List<ResumeExtractionResult.ProjectData> extractProjectsDeterministic(String text, List<String> fallbackStack) {
        List<ResumeExtractionResult.ProjectData> projects = new ArrayList<>();
        String[] lines = text.split("\\r?\\n");
        boolean inProjects = false;
        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty()) continue;
            String lower = line.toLowerCase();
            if (lower.matches("^(academic\\s+|personal\\s+|key\\s+)?projects?:?$")) {
                inProjects = true;
                continue;
            }
            if (inProjects && lower.matches("^(education|experience|skills|certifications|achievements|summary|declaration):?$")) {
                break;
            }
            if (inProjects && line.length() >= 8 && projects.size() < 4) {
                String clean = line.replaceFirst("^[•\\-*\\d.)]+\\s*", "");
                if (clean.length() >= 5) {
                    String title = clean.length() > 70 ? clean.substring(0, 67) + "..." : clean;
                    projects.add(new ResumeExtractionResult.ProjectData(title, fallbackStack, clean));
                }
            }
        }
        return projects;
    }

    private boolean isEmpty(ResumeExtractionResult result) {
        if (result == null) {
            return true;
        }
        boolean noPrimarySkills = result.primarySkills() == null || result.primarySkills().isEmpty();
        boolean noSecondarySkills = result.secondarySkills() == null || result.secondarySkills().isEmpty();
        boolean noProjects = result.projects() == null || result.projects().isEmpty();
        return noPrimarySkills && noSecondarySkills && noProjects;
    }

    private ResumeExtractionResult filter(ResumeExtractionResult result) {
        List<String> filteredPrimarySkills = result.primarySkills() == null
                ? List.of()
                : result.primarySkills().stream()
                        .filter(s -> s != null && !s.isBlank())
                        .toList();

        List<String> filteredSecondarySkills = result.secondarySkills() == null
                ? List.of()
                : result.secondarySkills().stream()
                        .filter(s -> s != null && !s.isBlank())
                        .toList();

        List<ResumeExtractionResult.ProjectData> filteredProjects = result.projects() == null
                ? List.of()
                : result.projects().stream()
                        .filter(p -> p != null && p.name() != null && !p.name().isBlank())
                        .toList();

        return new ResumeExtractionResult(filteredPrimarySkills, filteredSecondarySkills, filteredProjects);
    }
}
