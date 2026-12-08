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
            "Return JSON with 'primarySkills' array (top 5 to 8 core technical skills most relevant to the candidate's main experience), " +
            "'secondarySkills' array (supporting tools/technologies not already in primarySkills), " +
            "and 'projects' array (maximum 3 to 4 distinct projects; NEVER split bullet points of the same project into separate projects). " +
            "Each project must have a short 'name' (3-6 words), 'techStack' (only technologies used in that project), " +
            "and a concise 1-2 sentence 'description'. " +
            "Example: { \"primarySkills\": [...], \"secondarySkills\": [...], \"projects\": [...] }. " +
            "Do not include candidate name, email, or phone number. Do not invent skills not present in the resume.";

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
        String currentTitle = null;
        StringBuilder currentDesc = new StringBuilder();

        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty()) continue;
            String lower = line.toLowerCase();

            if (lower.matches("^(academic\\s+|personal\\s+|key\\s+|major\\s+)?projects?:?$")) {
                inProjects = true;
                continue;
            }
            if (inProjects && lower.matches("^(education|work\\s+experience|experience|skills|technical\\s+skills|certifications|achievements|summary|declaration|languages):?$")) {
                break;
            }
            if (!inProjects) continue;

            boolean isBullet = line.matches("^[•\\-*\\u2022]\\s*.*");
            String clean = line.replaceFirst("^[•\\-*\\u2022\\d.)]+\\s*", "").trim();
            if (clean.length() < 4) continue;

            // A short non-bullet line (or a numbered header) starts a new project; bullets append to current project
            boolean looksLikeTitle = !isBullet && clean.length() <= 85 && (
                    currentTitle == null || currentDesc.length() > 0 || line.matches("^\\d+[.)]\\s+.*")
            );

            if (looksLikeTitle) {
                if (currentTitle != null && projects.size() < 4) {
                    projects.add(buildProjectData(currentTitle, currentDesc.toString(), fallbackStack));
                }
                if (projects.size() >= 4) {
                    currentTitle = null;
                    break;
                }
                currentTitle = clean.length() > 65 ? clean.substring(0, 62) + "..." : clean;
                currentDesc.setLength(0);
            } else if (currentTitle != null && currentDesc.length() < 260) {
                if (currentDesc.length() > 0) currentDesc.append(" ");
                currentDesc.append(clean);
            }
        }

        if (currentTitle != null && projects.size() < 4) {
            projects.add(buildProjectData(currentTitle, currentDesc.toString(), fallbackStack));
        }
        return projects;
    }

    private ResumeExtractionResult.ProjectData buildProjectData(
            String title,
            String desc,
            List<String> fallbackStack
    ) {
        String combined = (title + " " + desc).trim();
        List<String> projectStack = new ArrayList<>();
        for (String skill : KNOWN_SKILLS) {
            Pattern p = Pattern.compile("(?i)(?<![a-zA-Z0-9])" + Pattern.quote(skill) + "(?![a-zA-Z0-9])");
            if (p.matcher(combined).find()) {
                projectStack.add(skill);
            }
        }
        if (projectStack.isEmpty() && fallbackStack != null) {
            projectStack = fallbackStack.stream().limit(3).toList();
        }
        String finalDesc = desc.isBlank() ? title : (desc.length() > 260 ? desc.substring(0, 257) + "..." : desc);
        return new ResumeExtractionResult.ProjectData(title, projectStack, finalDesc);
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
                        .limit(4)
                        .toList();

        return new ResumeExtractionResult(filteredPrimarySkills, filteredSecondarySkills, filteredProjects);
    }
}
