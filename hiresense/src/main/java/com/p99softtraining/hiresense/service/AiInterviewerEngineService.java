package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.AiInterviewTurn;
import com.p99softtraining.hiresense.enums.Verdict;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.List;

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

    public OpeningQuestion generateOpeningQuestion(
            String driveTitle,
            String jobDescription,
            String topics,
            String difficulty,
            String candidateName,
            String resumeSkills
    ) {
        String topicFocus = (topics != null && !topics.isBlank()) ? topics.strip() : (resumeSkills != null ? resumeSkills : "Core Technical");
        String systemPrompt =
                "You are an experienced, empathetic, and rigorous AI Technical Interviewer conducting a live interview. " +
                "Ask ONE clear, practical opening interview question tailored to the focus topics and role. " +
                "Return ONLY valid JSON: {\"questionText\": \"...\", \"skill\": \"...\"}.";

        String userPrompt = String.format(
                "Candidate: %s%nRole: %s%nDifficulty: %s%nPriority Topics: %s%nJob Description: %s",
                candidateName, driveTitle, difficulty != null ? difficulty : "MEDIUM",
                topicFocus, jobDescription != null ? jobDescription : "(none)"
        );

        try {
            String raw = chatClient.prompt().system(systemPrompt).user(userPrompt).call().content();
            JsonNode node = parseJson(raw);
            if (node != null && !node.path("questionText").asText("").isBlank()) {
                return new OpeningQuestion(
                        node.path("questionText").asText().strip(),
                        node.path("skill").asText(firstTopic(topicFocus)).strip()
                );
            }
        } catch (Exception ex) {
            log.warn("AI opening question fallback ({})", ex.getMessage());
        }

        String primaryTopic = firstTopic(topicFocus);
        return new OpeningQuestion(
                "Hi " + candidateName + ", welcome to your interview for " + driveTitle +
                        "! Let's start with " + primaryTopic + ": can you explain a real-world problem you solved using " + primaryTopic +
                        " and the key design trade-offs you made?",
                primaryTopic
        );
    }

    public TurnEvaluation evaluateAndRespond(
            String driveTitle,
            String topics,
            String difficulty,
            String currentQuestion,
            String currentSkill,
            String candidateAnswer,
            List<String> previouslyAskedQuestions,
            boolean canFollowUp,
            boolean isLastCoreQuestion
    ) {
        String systemPrompt =
                "You are an AI Technical Interviewer conducting a live conversational interview. " +
                "Given the question asked and the candidate's answer:\n" +
                "1. Understand what the candidate explained, what was accurate, and what was missed.\n" +
                "2. Evaluate fairly: scoreOutOf10 (0-10) and verdict (GOOD if >=7, AVERAGE if 4-6, POOR if <=3).\n" +
                "3. Write a natural, constructive 1-2 sentence conversational aiReply acknowledging their specific points.\n" +
                "4. Decide action:\n" +
                "   - If canFollowUp=true and the answer is partial/vague or worth probing deeper, set action=\"FOLLOW_UP\" and provide a targeted follow-up question in nextQuestion.\n" +
                "   - Else if isLastCoreQuestion=false, set action=\"NEXT_QUESTION\" and provide a fresh practical question on the priority topics (not repeating previous questions).\n" +
                "   - Else set action=\"CONCLUDE\" and leave nextQuestion empty.\n" +
                "Return ONLY valid JSON: {\"understandingSummary\":\"...\",\"scoreOutOf10\":7,\"verdict\":\"GOOD|AVERAGE|POOR\",\"aiReply\":\"...\",\"action\":\"FOLLOW_UP|NEXT_QUESTION|CONCLUDE\",\"nextQuestion\":\"...\",\"nextSkill\":\"...\"}";

        String userPrompt = String.format(
                "Role: %s%nPriority Topics: %s%nDifficulty: %s%nCurrent Skill: %s%nQuestion Asked: %s%nCandidate Answer: %s%ncanFollowUp: %s%nisLastCoreQuestion: %s%nPreviously Asked Questions: %s",
                driveTitle,
                topics != null && !topics.isBlank() ? topics : "Core Technical",
                difficulty != null ? difficulty : "MEDIUM",
                currentSkill != null ? currentSkill : "General",
                currentQuestion,
                candidateAnswer,
                canFollowUp,
                isLastCoreQuestion,
                String.join(" | ", previouslyAskedQuestions)
        );

        try {
            String raw = chatClient.prompt().system(systemPrompt).user(userPrompt).call().content();
            JsonNode node = parseJson(raw);
            if (node != null && !node.path("aiReply").asText("").isBlank()) {
                int score = Math.max(0, Math.min(10, node.path("scoreOutOf10").asInt(5)));
                Verdict v = parseVerdict(node.path("verdict").asText(""), score);
                String action = node.path("action").asText("NEXT_QUESTION").toUpperCase();
                if ("FOLLOW_UP".equals(action) && !canFollowUp) {
                    action = isLastCoreQuestion ? "CONCLUDE" : "NEXT_QUESTION";
                }
                if ("NEXT_QUESTION".equals(action) && isLastCoreQuestion) {
                    action = "CONCLUDE";
                }
                return new TurnEvaluation(
                        node.path("understandingSummary").asText("Evaluated candidate response.").strip(),
                        score,
                        v,
                        node.path("aiReply").asText().strip(),
                        action,
                        node.path("nextQuestion").asText("").strip(),
                        node.path("nextSkill").asText(firstTopic(topics)).strip()
                );
            }
        } catch (Exception ex) {
            log.warn("AI turn evaluation fallback ({})", ex.getMessage());
        }

        // Deterministic fallback if LLM unavailable
        int len = candidateAnswer != null ? candidateAnswer.trim().length() : 0;
        int score = len >= 180 ? 8 : len >= 70 ? 6 : 3;
        Verdict v = score >= 7 ? Verdict.GOOD : score >= 4 ? Verdict.AVERAGE : Verdict.POOR;
        String action = isLastCoreQuestion ? "CONCLUDE" : "NEXT_QUESTION";
        String nextTopic = firstTopic(topics);
        return new TurnEvaluation(
                "Candidate provided a " + (len >= 70 ? "structured" : "brief") + " response.",
                score,
                v,
                "Thank you for sharing your perspective. Let's continue.",
                action,
                "CONCLUDE".equals(action) ? "" : "How would you handle edge cases, debugging, and scalability for " + nextTopic + " in production?",
                nextTopic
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
                    .system("Summarize the candidate's AI interview performance in 3-4 concise sentences: key strengths, areas for improvement, and overall readiness.")
                    .user("Candidate: " + candidateName + "\nRole: " + driveTitle + "\n\nTranscript:\n" + transcript)
                    .call()
                    .content();
            if (raw != null && !raw.isBlank()) return raw.strip();
        } catch (Exception ignored) {}
        return "Completed AI-conducted interview for " + driveTitle + " across " + turns.size() + " turn(s).";
    }

    private JsonNode parseJson(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            String clean = raw.trim();
            if (clean.startsWith("```")) {
                clean = clean.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "").trim();
            }
            return objectMapper.readTree(clean);
        } catch (Exception e) {
            return null;
        }
    }

    private Verdict parseVerdict(String raw, int score) {
        try {
            return Verdict.valueOf(raw.trim().toUpperCase());
        } catch (Exception e) {
            return score >= 7 ? Verdict.GOOD : score >= 4 ? Verdict.AVERAGE : Verdict.POOR;
        }
    }

    private String firstTopic(String topics) {
        if (topics == null || topics.isBlank()) return "Core Technical";
        String first = topics.split(",")[0].trim();
        return first.isBlank() ? "Core Technical" : first;
    }
}
