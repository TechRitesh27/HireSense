package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.AiInterviewTurn;
import com.p99softtraining.hiresense.enums.Verdict;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiInterviewerEngineService {

    private final ChatClient chatClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public record OpeningQuestion(String questionText, String skill) {}

    public record TurnEvaluation(
            String understandingSummary,
            int scoreOutOf10,
            Verdict verdict,
            String aiReply,
            String action, // FOLLOW_UP | NEXT_QUESTION | CONCLUDE
            String nextQuestion,
            String nextSkill
    ) {}

    private record TurnEvaluationLlm(
            String understandingSummary,
            Integer scoreOutOf10,
            String verdict,
            String aiReply,
            String action,
            String nextQuestion,
            String nextSkill
    ) {}

    public OpeningQuestion generateOpeningQuestion(
            String driveTitle,
            String jobDescription,
            String topics,
            String difficulty,
            String questionStyle,
            String candidateName,
            String resumeContext
    ) {
        List<String> topicList = parseTopics(topics, resumeContext);
        String topicFocus = String.join(", ", topicList);
        String primaryTopic = topicList.get(0);

        String systemPrompt =
                "You are a Senior Staff Engineer conducting a realistic, live 1-on-1 technical interview.\n" +
                "Rules:\n" +
                "1. Ask ONE clear, practical, real-world opening question strictly relevant to the Role, Job Description, Priority Topics, and the Candidate's Technical Resume Skills/Projects (if provided).\n" +
                "2. If Recruiter Question Guidance is provided, strictly follow that style and focus.\n" +
                "3. Focus on real-world engineering scenarios (building features, debugging issues, API/data design, performance, or trade-offs in their projects) — NEVER ask generic textbook definitions like 'What is X?' or unrelated trivia.\n" +
                "4. Write in natural, clear spoken English (1-3 concise sentences). Do NOT use markdown, asterisks, bullet points, or code blocks.\n" +
                "5. Briefly greet the candidate by first name and ask the question directly.\n" +
                "6. Return ONLY valid JSON with keys: questionText, skill.";

        String userPrompt = String.format(
                "Candidate: %s%nRole: %s%nDifficulty: %s%nPriority Topics: %s%nRecruiter Question Guidance: %s%nJob Description: %s%nCandidate Resume Skills & Projects: %s",
                safe(candidateName, "Candidate"),
                safe(driveTitle, "Software Engineer"),
                safe(difficulty, "MEDIUM"),
                topicFocus,
                truncate(safe(questionStyle, "(standard real-world technical interview)"), 600),
                truncate(safe(jobDescription, "(not provided)"), 1200),
                truncate(safe(resumeContext, "(not provided)"), 800)
        );

        try {
            OpeningQuestion aiOut = chatClient.prompt()
                    .system(systemPrompt)
                    .user(userPrompt)
                    .call()
                    .entity(OpeningQuestion.class);
            if (aiOut != null && aiOut.questionText() != null && !aiOut.questionText().isBlank()) {
                return new OpeningQuestion(
                        cleanSpokenText(aiOut.questionText()),
                        safe(aiOut.skill(), primaryTopic)
                );
            }
        } catch (Exception ex) {
            log.warn("Structured opening question failed, trying raw JSON fallback: {}", ex.getMessage());
            try {
                String raw = chatClient.prompt().system(systemPrompt).user(userPrompt).call().content();
                JsonNode node = parseJson(raw);
                if (node != null && !node.path("questionText").asText("").isBlank()) {
                    return new OpeningQuestion(
                            cleanSpokenText(node.path("questionText").asText()),
                            safe(node.path("skill").asText(""), primaryTopic)
                    );
                }
            } catch (Exception inner) {
                log.warn("AI opening question fallback ({})", inner.getMessage());
            }
        }

        String firstName = safe(candidateName, "there").split("\\s+")[0];
        return new OpeningQuestion(
                "Hi " + firstName + ", welcome to your interview for " + safe(driveTitle, "this role") +
                        ". To start with " + primaryTopic + ", can you walk me through a real-world feature or bug you worked on using " +
                        primaryTopic + " and explain one key technical trade-off you had to make?",
                primaryTopic
        );
    }

    public TurnEvaluation evaluateAndRespond(
            String driveTitle,
            String jobDescription,
            String topics,
            String difficulty,
            String questionStyle,
            String resumeContext,
            String currentQuestion,
            String currentSkill,
            String candidateAnswer,
            List<String> previouslyAskedQuestions,
            List<String> coveredSkills,
            boolean canFollowUp,
            boolean isLastCoreQuestion
    ) {
        List<String> topicList = parseTopics(topics, resumeContext);
        String nextSuggestedTopic = pickNextTopic(topicList, coveredSkills, currentSkill);

        String systemPrompt =
                "You are a Senior Staff Engineer conducting a live conversational technical interview.\n" +
                "Evaluate the candidate's answer and decide the next step:\n" +
                "1. Understand what the candidate actually said. If the answer is off-topic, nonsensical, or just repeated words, score it 1-3 (POOR) and politely note what was missing.\n" +
                "2. Score fairly from 0-10 (GOOD >= 7, AVERAGE 4-6, POOR <= 3) based on technical accuracy, real-world reasoning, and clarity.\n" +
                "3. Write aiReply: 1-2 clear, natural spoken sentences acknowledging specific points from their answer (or gently redirecting if incomplete). No markdown or bullets.\n" +
                "4. Choose action:\n" +
                "   - FOLLOW_UP (ONLY if canFollowUp=true and the answer was partial, vague, or mentions an interesting detail worth probing deeper): ask one targeted follow-up question in nextQuestion.\n" +
                "   - NEXT_QUESTION (if isLastCoreQuestion=false): ask a FRESH, practical, real-world engineering scenario question strictly relevant to the Role, Job Description, Recruiter Question Guidance, Priority Topics, and the Candidate's Technical Resume Skills/Projects — preferably on Suggested Next Topic.\n" +
                "   - CONCLUDE (if isLastCoreQuestion=true and not following up): leave nextQuestion empty.\n" +
                "5. CRITICAL ANTI-REPETITION & RELEVANCE RULES:\n" +
                "   - NEVER repeat, rephrase, or ask a variation of ANY question in Previously Asked Questions.\n" +
                "   - NEVER ask generic textbook definitions or off-topic trivia unrelated to the Role/Topics/Resume Skills.\n" +
                "   - If Recruiter Question Guidance is provided, strictly follow it.\n" +
                "   - Write nextQuestion in clear, plain spoken English (1-3 sentences, no markdown).\n" +
                "6. Return ONLY valid JSON with keys: understandingSummary, scoreOutOf10, verdict, aiReply, action, nextQuestion, nextSkill.";

        String userPrompt = String.format(
                "Role: %s%nJob Description: %s%nPriority Topics: %s%nSuggested Next Topic: %s%nDifficulty: %s%nRecruiter Question Guidance: %s%nCandidate Resume Skills & Projects: %s%n" +
                "Current Skill: %s%nQuestion Asked: %s%nCandidate Answer: %s%ncanFollowUp: %s%nisLastCoreQuestion: %s%nPreviously Asked Questions:%n%s",
                safe(driveTitle, "Software Engineer"),
                truncate(safe(jobDescription, "(not provided)"), 900),
                String.join(", ", topicList),
                nextSuggestedTopic,
                safe(difficulty, "MEDIUM"),
                truncate(safe(questionStyle, "(standard real-world technical interview)"), 500),
                truncate(safe(resumeContext, "(not provided)"), 700),
                safe(currentSkill, topicList.get(0)),
                currentQuestion,
                candidateAnswer,
                canFollowUp,
                isLastCoreQuestion,
                formatPreviousQuestions(previouslyAskedQuestions)
        );

        TurnEvaluation parsed = callEvaluationLlm(systemPrompt, userPrompt, canFollowUp, isLastCoreQuestion, nextSuggestedTopic);
        if (parsed != null) {
            if (!"CONCLUDE".equals(parsed.action()) && isDuplicateQuestion(parsed.nextQuestion(), previouslyAskedQuestions)) {
                log.info("Detected repeated AI question; requesting a fresh non-repeated question on {}", nextSuggestedTopic);
                String retryPrompt = userPrompt + "\n\nIMPORTANT: Your previous nextQuestion was too similar to an already asked question. " +
                        "Generate a COMPLETELY DIFFERENT real-world scenario question specifically about " + nextSuggestedTopic + ".";
                TurnEvaluation retried = callEvaluationLlm(systemPrompt, retryPrompt, canFollowUp, isLastCoreQuestion, nextSuggestedTopic);
                if (retried != null && ("CONCLUDE".equals(retried.action()) || !isDuplicateQuestion(retried.nextQuestion(), previouslyAskedQuestions))) {
                    return retried;
                }
                // Replace only the repeated question with a guaranteed non-repeated real-world scenario
                String fresh = pickNonRepeatedFallbackQuestion(nextSuggestedTopic, driveTitle, difficulty, previouslyAskedQuestions);
                return new TurnEvaluation(
                        parsed.understandingSummary(),
                        parsed.scoreOutOf10(),
                        parsed.verdict(),
                        parsed.aiReply(),
                        "CONCLUDE".equals(parsed.action()) ? "CONCLUDE" : "NEXT_QUESTION",
                        fresh,
                        nextSuggestedTopic
                );
            }
            return parsed;
        }

        // Deterministic fallback if LLM is temporarily unavailable
        int score = estimateFallbackScore(candidateAnswer);
        Verdict v = score >= 7 ? Verdict.GOOD : score >= 4 ? Verdict.AVERAGE : Verdict.POOR;
        String action = isLastCoreQuestion ? "CONCLUDE" : "NEXT_QUESTION";
        String nextQ = "CONCLUDE".equals(action)
                ? ""
                : pickNonRepeatedFallbackQuestion(nextSuggestedTopic, driveTitle, difficulty, previouslyAskedQuestions);
        String reply = score <= 3
                ? "It sounds like that response was brief or unclear, so let's move to a fresh scenario."
                : "Thanks for walking through your approach. Let's explore another practical scenario next.";
        return new TurnEvaluation(
                "Evaluated response (" + (score >= 7 ? "solid detail" : score >= 4 ? "moderate detail" : "brief or unclear") + ").",
                score,
                v,
                reply,
                action,
                nextQ,
                nextSuggestedTopic
        );
    }

    public String generateExecutiveSummary(String candidateName, String driveTitle, List<AiInterviewTurn> turns) {
        StringBuilder transcript = new StringBuilder();
        for (AiInterviewTurn t : turns) {
            if (t.getCandidateAnswer() == null) continue;
            transcript.append("Q: ").append(t.getQuestionText())
                    .append("\nA: ").append(t.getCandidateAnswer())
                    .append("\nScore: ").append(t.getScoreOutOf10()).append("/10 (").append(t.getVerdict()).append(")\n\n");
        }
        try {
            String raw = chatClient.prompt()
                    .system("Summarize the candidate's AI interview performance in 3-4 clear, plain-text sentences covering technical strengths, gaps, and overall readiness for the role. Do not use markdown.")
                    .user("Candidate: " + candidateName + "\nRole: " + driveTitle + "\n\nTranscript:\n" + transcript)
                    .call()
                    .content();
            if (raw != null && !raw.isBlank()) return cleanSpokenText(raw);
        } catch (Exception ignored) {}
        return "Completed AI-conducted interview for " + driveTitle + " across " + turns.size() + " turn(s).";
    }

    private TurnEvaluation callEvaluationLlm(
            String systemPrompt,
            String userPrompt,
            boolean canFollowUp,
            boolean isLastCoreQuestion,
            String fallbackSkill
    ) {
        try {
            TurnEvaluationLlm res = chatClient.prompt()
                    .system(systemPrompt)
                    .user(userPrompt)
                    .call()
                    .entity(TurnEvaluationLlm.class);
            if (res != null && res.aiReply() != null && !res.aiReply().isBlank()) {
                return normalizeTurnEval(
                        res.understandingSummary(),
                        res.scoreOutOf10() != null ? res.scoreOutOf10() : 5,
                        res.verdict(),
                        res.aiReply(),
                        res.action(),
                        res.nextQuestion(),
                        res.nextSkill(),
                        canFollowUp,
                        isLastCoreQuestion,
                        fallbackSkill
                );
            }
        } catch (Exception ex) {
            log.warn("Structured turn evaluation failed, trying raw JSON fallback: {}", ex.getMessage());
            try {
                String raw = chatClient.prompt().system(systemPrompt).user(userPrompt).call().content();
                JsonNode node = parseJson(raw);
                if (node != null && !node.path("aiReply").asText("").isBlank()) {
                    return normalizeTurnEval(
                            node.path("understandingSummary").asText("Evaluated candidate response."),
                            node.path("scoreOutOf10").asInt(5),
                            node.path("verdict").asText(""),
                            node.path("aiReply").asText(),
                            node.path("action").asText("NEXT_QUESTION"),
                            node.path("nextQuestion").asText(""),
                            node.path("nextSkill").asText(fallbackSkill),
                            canFollowUp,
                            isLastCoreQuestion,
                            fallbackSkill
                    );
                }
            } catch (Exception inner) {
                log.warn("AI turn evaluation fallback ({})", inner.getMessage());
            }
        }
        return null;
    }

    private TurnEvaluation normalizeTurnEval(
            String understandingSummary,
            int rawScore,
            String rawVerdict,
            String aiReply,
            String rawAction,
            String nextQuestion,
            String nextSkill,
            boolean canFollowUp,
            boolean isLastCoreQuestion,
            String fallbackSkill
    ) {
        int score = Math.max(0, Math.min(10, rawScore));
        Verdict verdict = parseVerdict(rawVerdict, score);
        String action = rawAction != null ? rawAction.trim().toUpperCase(Locale.ROOT) : "NEXT_QUESTION";
        if ("FOLLOW_UP".equals(action) && !canFollowUp) {
            action = isLastCoreQuestion ? "CONCLUDE" : "NEXT_QUESTION";
        }
        if ("NEXT_QUESTION".equals(action) && isLastCoreQuestion) {
            action = "CONCLUDE";
        }
        String cleanNextQ = "CONCLUDE".equals(action) ? "" : cleanSpokenText(nextQuestion);
        if (!"CONCLUDE".equals(action) && cleanNextQ.isBlank()) {
            action = isLastCoreQuestion ? "CONCLUDE" : "NEXT_QUESTION";
        }
        return new TurnEvaluation(
                cleanSpokenText(safe(understandingSummary, "Evaluated candidate response.")),
                score,
                verdict,
                cleanSpokenText(aiReply),
                action,
                cleanNextQ,
                safe(nextSkill, fallbackSkill)
        );
    }

    private JsonNode parseJson(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            String clean = raw.trim();
            if (clean.startsWith("```")) {
                clean = clean.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "").trim();
            }
            int firstBrace = clean.indexOf('{');
            int lastBrace = clean.lastIndexOf('}');
            if (firstBrace >= 0 && lastBrace > firstBrace) {
                clean = clean.substring(firstBrace, lastBrace + 1);
            }
            return objectMapper.readTree(clean);
        } catch (Exception e) {
            return null;
        }
    }

    private Verdict parseVerdict(String raw, int score) {
        try {
            return Verdict.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            return score >= 7 ? Verdict.GOOD : score >= 4 ? Verdict.AVERAGE : Verdict.POOR;
        }
    }

    private List<String> parseTopics(String topics, String resumeContext) {
        List<String> list = new ArrayList<>();
        if (topics != null && !topics.isBlank()) {
            for (String part : topics.split("[,;|]+")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty() && !list.contains(trimmed)) {
                    list.add(trimmed);
                }
            }
        }
        if (list.isEmpty() && resumeContext != null && !resumeContext.isBlank()) {
            for (String part : resumeContext.split("[,;|]+")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty() && trimmed.length() <= 40 && !list.contains(trimmed)) {
                    list.add(trimmed);
                    if (list.size() >= 4) break;
                }
            }
        }
        if (list.isEmpty()) {
            list.add("Core Software Engineering");
        }
        return list;
    }

    private String pickNextTopic(List<String> topicList, List<String> coveredSkills, String currentSkill) {
        if (topicList.size() == 1) return topicList.get(0);
        Map<String, Integer> counts = new HashMap<>();
        for (String t : topicList) counts.put(t, 0);
        if (coveredSkills != null) {
            for (String c : coveredSkills) {
                if (c == null) continue;
                for (String t : topicList) {
                    if (t.equalsIgnoreCase(c.trim()) || c.toLowerCase(Locale.ROOT).contains(t.toLowerCase(Locale.ROOT))) {
                        counts.put(t, counts.get(t) + 1);
                    }
                }
            }
        }
        String best = topicList.get(0);
        int minCount = Integer.MAX_VALUE;
        for (String t : topicList) {
            int c = counts.getOrDefault(t, 0);
            boolean isCurrent = currentSkill != null && t.equalsIgnoreCase(currentSkill.trim());
            int effective = c + (isCurrent ? 1 : 0);
            if (effective < minCount) {
                minCount = effective;
                best = t;
            }
        }
        return best;
    }

    private boolean isDuplicateQuestion(String candidateQ, List<String> previouslyAsked) {
        if (candidateQ == null || candidateQ.isBlank() || previouslyAsked == null || previouslyAsked.isEmpty()) {
            return false;
        }
        String normNew = normalizeForComparison(candidateQ);
        Set<String> newTokens = meaningfulTokens(normNew);
        for (String prev : previouslyAsked) {
            if (prev == null || prev.isBlank()) continue;
            String normPrev = normalizeForComparison(prev);
            if (normNew.equals(normPrev) || normNew.contains(normPrev) || normPrev.contains(normNew)) {
                return true;
            }
            Set<String> prevTokens = meaningfulTokens(normPrev);
            if (!newTokens.isEmpty() && !prevTokens.isEmpty()) {
                Set<String> intersection = new HashSet<>(newTokens);
                intersection.retainAll(prevTokens);
                Set<String> union = new HashSet<>(newTokens);
                union.addAll(prevTokens);
                double jaccard = (double) intersection.size() / union.size();
                if (jaccard >= 0.60) {
                    return true;
                }
            }
        }
        return false;
    }

    private String pickNonRepeatedFallbackQuestion(
            String topic,
            String driveTitle,
            String difficulty,
            List<String> previouslyAsked
    ) {
        String role = safe(driveTitle, "this role");
        List<String> pool = List.of(
                "Suppose a production service using " + topic + " suddenly slows down under peak traffic for " + role + ". How would you isolate the root cause and fix it without downtime?",
                "If you had to design a reliable workflow or module in " + topic + " from scratch, how would you handle validation, error recovery, and edge cases?",
                "Tell me about a subtle bug you might encounter when working with " + topic + " in a team codebase. How would you reproduce, test, and prevent regressions for it?",
                "When integrating " + topic + " with external APIs or databases in " + role + ", what security, performance, and data-consistency checks do you put in place?",
                "How would you refactor a tightly coupled or hard-to-test component built with " + topic + " so other engineers can safely extend it?",
                "In a " + safe(difficulty, "MEDIUM").toLowerCase(Locale.ROOT) + "-scale project using " + topic + ", what monitoring, logging, or automated tests would you add before shipping to production?"
        );
        for (String candidate : pool) {
            if (!isDuplicateQuestion(candidate, previouslyAsked)) {
                return candidate;
            }
        }
        return "In your experience with " + topic + ", what is one architectural mistake teams commonly make and how would you avoid it?";
    }

    private int estimateFallbackScore(String answer) {
        if (answer == null || answer.isBlank()) return 1;
        String[] words = answer.trim().split("\\s+");
        if (words.length < 8) return 3;
        Set<String> unique = Arrays.stream(words)
                .map(w -> w.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", ""))
                .filter(w -> !w.isEmpty())
                .collect(Collectors.toSet());
        double diversity = (double) unique.size() / words.length;
        if (diversity < 0.35) return 2; // Repeated/stuttered/spam text
        if (unique.size() >= 30) return 7;
        if (unique.size() >= 15) return 6;
        return 4;
    }

    private String formatPreviousQuestions(List<String> asked) {
        if (asked == null || asked.isEmpty()) return "(none)";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < asked.size(); i++) {
            sb.append(i + 1).append(". ").append(asked.get(i)).append('\n');
        }
        return sb.toString().trim();
    }

    private String cleanSpokenText(String text) {
        if (text == null) return "";
        return text
                .replaceAll("\\*\\*|__|`|#", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String normalizeForComparison(String text) {
        return text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s]", " ").replaceAll("\\s+", " ").trim();
    }

    private Set<String> meaningfulTokens(String normalized) {
        Set<String> stop = Set.of("the", "and", "for", "with", "that", "this", "what", "how", "would", "you", "your", "are", "can", "from", "into", "when", "have");
        return Arrays.stream(normalized.split("\\s+"))
                .filter(w -> w.length() > 2 && !stop.contains(w))
                .collect(Collectors.toSet());
    }

    private String safe(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.strip() : fallback;
    }

    private String truncate(String val, int max) {
        if (val == null || val.length() <= max) return val;
        return val.substring(0, max) + "...";
    }
}
