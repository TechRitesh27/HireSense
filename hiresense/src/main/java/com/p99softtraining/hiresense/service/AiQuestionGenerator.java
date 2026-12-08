package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.GeneratedQuestion;
import com.p99softtraining.hiresense.enums.DifficultyLevel;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiQuestionGenerator {

    /**
     * System prompt sent to the LLM on every generation request.
     * Kept package-private so unit tests can assert on its content.
     */
    static final String SYSTEM_PROMPT =
            "You are an interview question generator. Given job description context, JD required skills, " +
            "candidate primary skills, secondary skills, difficulty level, and a count, generate exactly {count} interview questions. " +
            "When JD required skills or job description are provided, allocate ~70% of questions to JD-required competencies " +
            "and ~30% to verifying the candidate's resume skills/projects. Otherwise allocate ~80% to primary skills and ~20% to secondary skills. " +
            "Difficulty: EASY=conceptual/definitions, MEDIUM=applied/problem-solving, HARD=deep/system-design. " +
            "Return a JSON array: [{\"questionText\": \"...\", \"skill\": \"...\", \"difficultyLevel\": \"EASY|MEDIUM|HARD\"}]. " +
            "Every element must have a non-blank questionText and a valid difficultyLevel.";
    private final ChatClient chatClient;

    /**
     * Generates interview questions for a candidate session.
     *
     * @param primarySkills   comma-separated primary (role-specific) skills
     * @param secondarySkills comma-separated secondary skills (may be empty)
     * @param difficulty      the requested difficulty level
     * @param count           the number of questions to generate (≥ 1)
     * @return a non-null, possibly-empty list of {@link GeneratedQuestion} objects
     * @throws AiQuestionGenerationException if the LLM fails or returns unusable output after retry
     */
    public List<GeneratedQuestion> generate(
            List<String> primarySkills,
            List<String> secondarySkills,
            DifficultyLevel difficulty,
            int count
    ) {
        return generate(primarySkills, secondarySkills, List.of(), null, difficulty, count);
    }

    public List<GeneratedQuestion> generate(
            List<String> primarySkills,
            List<String> secondarySkills,
            List<String> requiredSkills,
            String jobDescription,
            DifficultyLevel difficulty,
            int count
    ) {
        String userPrompt = buildUserPrompt(primarySkills, secondarySkills, requiredSkills, jobDescription, difficulty, count);

        try {
            List<GeneratedQuestion> result = callLlm(userPrompt);
            if (isNullOrEmpty(result)) {
                result = callLlm(userPrompt);
            }
            if (!isNullOrEmpty(result)) {
                List<GeneratedQuestion> filtered = filter(result);
                if (!filtered.isEmpty()) {
                    return filtered;
                }
            }
            log.warn("LLM returned empty interview questions; using curated skill-based fallback.");
        } catch (Exception ex) {
            log.warn("LLM interview question generation unavailable ({}); using curated skill-based fallback.", ex.getMessage());
        }

        return generateDeterministic(primarySkills, secondarySkills, requiredSkills, difficulty, count);
    }

    private List<GeneratedQuestion> generateDeterministic(
            List<String> primarySkills,
            List<String> secondarySkills,
            List<String> requiredSkills,
            DifficultyLevel difficulty,
            int count
    ) {
        DifficultyLevel diff = difficulty != null ? difficulty : DifficultyLevel.MEDIUM;
        Set<String> targetSkills = new LinkedHashSet<>();
        if (requiredSkills != null) requiredSkills.stream().filter(s -> s != null && !s.isBlank()).forEach(s -> targetSkills.add(s.trim()));
        if (primarySkills != null) primarySkills.stream().filter(s -> s != null && !s.isBlank()).forEach(s -> targetSkills.add(s.trim()));
        if (secondarySkills != null) secondarySkills.stream().filter(s -> s != null && !s.isBlank()).forEach(s -> targetSkills.add(s.trim()));
        if (targetSkills.isEmpty()) {
            targetSkills.addAll(List.of("Core Technical", "Problem Solving", "System Design", "Database"));
        }

        List<GeneratedQuestion> pool = new ArrayList<>();
        for (String skill : targetSkills) {
            if (diff == DifficultyLevel.EASY) {
                pool.add(new GeneratedQuestion(
                        "Explain the core concepts and most common real-world use cases of " + skill + ".",
                        skill, diff));
                pool.add(new GeneratedQuestion(
                        "What common pitfalls or mistakes do developers run into when working with " + skill + ", and how do you avoid them?",
                        skill, diff));
            } else if (diff == DifficultyLevel.HARD) {
                pool.add(new GeneratedQuestion(
                        "How would you design a high-throughput, fault-tolerant production component using " + skill + "? Discuss bottlenecks and trade-offs.",
                        skill, diff));
                pool.add(new GeneratedQuestion(
                        "Describe a complex debugging or performance optimization challenge you solved involving " + skill + ".",
                        skill, diff));
            } else {
                pool.add(new GeneratedQuestion(
                        "Walk through how you used " + skill + " in a recent project. What architectural or implementation decisions did you make?",
                        skill, diff));
                pool.add(new GeneratedQuestion(
                        "How do you test, debug, and ensure reliability in code built with " + skill + "?",
                        skill, diff));
            }
        }

        Collections.shuffle(pool);
        int bounded = Math.max(1, Math.min(count, pool.size()));
        return pool.subList(0, bounded);
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private String buildUserPrompt(
            List<String> primarySkills,
            List<String> secondarySkills,
            List<String> requiredSkills,
            String jobDescription,
            DifficultyLevel difficulty,
            int count
    ) {
        String primary = primarySkills == null || primarySkills.isEmpty()
                ? "(none)"
                : String.join(", ", primarySkills);

        String secondary = secondarySkills == null || secondarySkills.isEmpty()
                ? "(none)"
                : String.join(", ", secondarySkills);

        String jdSkills = requiredSkills == null || requiredSkills.isEmpty()
                ? "(not specified)"
                : String.join(", ", requiredSkills);

        String jdText = (jobDescription == null || jobDescription.isBlank())
                ? "(not specified)"
                : jobDescription.strip();

        return String.format(
                "Job Description: %s%n" +
                "JD Required Skills: %s%n" +
                "Candidate Primary Skills: %s%n" +
                "Candidate Secondary Skills: %s%n" +
                "Difficulty: %s%n" +
                "Count: %d",
                jdText, jdSkills, primary, secondary, difficulty.name(), count
        );
    }

    private List<GeneratedQuestion> callLlm(String userPrompt) {
        return chatClient.prompt()
                .system(SYSTEM_PROMPT)
                .user(userPrompt)
                .call()
                .entity(new ParameterizedTypeReference<List<GeneratedQuestion>>() {});
    }

    private boolean isNullOrEmpty(List<GeneratedQuestion> questions) {
        return questions == null || questions.isEmpty();
    }

    /**
     * Removes entries that cannot be used:
     * <ul>
     *   <li>blank or null {@code questionText}</li>
     *   <li>null {@code difficultyLevel}</li>
     * </ul>
     */
    private List<GeneratedQuestion> filter(List<GeneratedQuestion> questions) {
        return questions.stream()
                .filter(q -> q != null
                        && q.questionText() != null && !q.questionText().isBlank()
                        && q.difficultyLevel() != null)
                .toList();
    }
}
