package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.AiInterviewTurn;
import com.p99softtraining.hiresense.enums.DifficultyLevel;
import com.p99softtraining.hiresense.enums.Verdict;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class InterviewQualityTest {
    private final ChatClient client = mock(ChatClient.class, RETURNS_DEEP_STUBS);
    private final AiInterviewerEngineService engine = new AiInterviewerEngineService(client);
    private static final String QUESTION = "How would you investigate a slow SQL query?";
    private static final String RESPONSE = """
            {"scoreOutOf10":8,"verdict":"POOR","evidence":"query plan","rationale":"Identified a diagnostic step.",
             "aiReply":"Thanks for explaining the plan.","action":"NEXT_QUESTION",
             "nextQuestion":"How would you investigate a slow SQL query?","nextSkill":"SQL"}
            """;

    private AiInterviewerEngineService.TurnEvaluation evaluate(String response, boolean last) {
        when(client.prompt().system(anyString()).user(anyString()).call().content()).thenReturn(response);
        clearInvocations(client);
        var result = engine.evaluateAndRespond("Engineer", "", "SQL", "MEDIUM", "", "",
                QUESTION, "SQL", "I would check the query plan.", List.of(QUESTION), List.of("SQL"), false, last);
        verify(client, times(1)).prompt();
        return result;
    }

    @Test void duplicateDoesNotRescore() {
        var result = evaluate(RESPONSE, false);
        assertThat(result.nextQuestion()).isNotBlank().isNotEqualTo(QUESTION);
        assertThat(result.verdict()).isEqualTo(Verdict.GOOD);
        assertThat(result.scoreOutOf10()).isEqualTo(8);
        assertThat(result.understandingSummary()).contains("query plan");
    }

    @Test void rejectsUnsupportedScoresAndPreventsEarlyConclusion() {
        for (String raw : List.of("invalid", "{}", RESPONSE.replace("query plan", "made up quote"),
                RESPONSE.replace(":8", ":11"), RESPONSE.replace(":8", ":null"))) {
            var result = evaluate(raw.replace("NEXT_QUESTION", "CONCLUDE"), false);
            assertThat(result.scoreOutOf10()).isNull();
            assertThat(result.verdict()).isNull();
            assertThat(result.action()).isEqualTo("NEXT_QUESTION");
            assertThat(result.nextQuestion()).isNotBlank();
        }
    }

    @Test void lastQuestionCannotRepeatOrAskAnExtraFollowup() {
        var result = evaluate(RESPONSE.replace("NEXT_QUESTION", "FOLLOW_UP"), true);
        assertThat(result.action()).isEqualTo("CONCLUDE");
        assertThat(result.nextQuestion()).isEmpty();
    }

    @Test void interviewTotalsRequireFullEvidenceAndWeightCoreQuestionsEqually() {
        var first = turn(8, false);
        var clarification = turn(6, true);
        assertThat(AiInterviewService.overallScore(List.of(first), 2)).isNull();
        assertThat(AiInterviewService.overallScore(List.of(first, turn(null, false)), 2)).isNull();
        assertThat(AiInterviewService.overallScore(List.of(first, clarification, turn(3, false)), 2)).isEqualTo(50);
    }

    private AiInterviewTurn turn(Integer score, boolean followup) {
        var turn = new AiInterviewTurn();
        turn.setCandidateAnswer("answer");
        turn.setScoreOutOf10(score);
        turn.setFollowup(followup);
        return turn;
    }

    @Test void offlineQuestionSetSupportsMaximumCountWithoutExactRepeats() {
        when(client.prompt()).thenThrow(new IllegalStateException());
        var questions = new AiQuestionGenerator(client).generate(List.of("Java"), List.of(), DifficultyLevel.HARD, 50);
        assertThat(questions).hasSize(50).allMatch(q -> q.skill().equals("Java") && q.difficultyLevel() == DifficultyLevel.HARD);
        assertThat(questions).extracting(q -> q.questionText()).doesNotHaveDuplicates();
    }

    @Test void rejectsInventedSkillsProjectsAndUnsupportedDescriptions() {
        var fake = new com.p99softtraining.hiresense.dto.ResumeExtractionResult(
                List.of("Java", "JavaScript"), List.of("AWS"),
                List.of(new com.p99softtraining.hiresense.dto.ResumeExtractionResult.ProjectData(
                        "Portfolio", List.of("AWS"), "saved millions")));
        when(client.prompt().system(anyString()).user(anyString()).call().entity(com.p99softtraining.hiresense.dto.ResumeExtractionResult.class)).thenReturn(fake);
        var result = new AiResumeExtractor(client).extract("JavaScript developer. Portfolio web app.");
        assertThat(result.primarySkills()).containsExactly("JavaScript");
        assertThat(result.secondarySkills()).isEmpty();
        assertThat(result.projects().getFirst().techStack()).isEmpty();
        assertThat(result.projects().getFirst().description()).isEmpty();
    }

    @Test void resumeFallbackDoesNotAttachUnrelatedSkillsToProjects() {
        when(client.prompt()).thenThrow(new IllegalStateException());
        var result = new AiResumeExtractor(client).extract("Skills: Java, SQL\nProjects\nPortfolio\n- Built a website");
        assertThat(result.projects().getFirst().techStack()).isEmpty();
    }

    @Test void checksAtsRubricAndIgnoresInconsistentOverallScore() {
        var valid = new AiAtsScorer.AiAtsEvaluation(99, 100, 0, 0, 0, 0, List.of(), List.of());
        assertThat(AiAtsScorer.validated(valid).orElseThrow().overallScore()).isEqualTo(40);
        var invalid = new AiAtsScorer.AiAtsEvaluation(99, -1, 0, 0, 0, 0, List.of(), List.of());
        assertThat(AiAtsScorer.validated(invalid)).isEmpty();
    }

    @Test void assessmentChecksCountsAndAnswers() {
        var draft = new com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest();
        draft.setTitle("Assessment");
        var q = new com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.McqQuestion();
        q.setQuestion("Which is the smallest?");
        q.setOptions(List.of("1","2","3","4"));
        draft.setMcqs(List.of(q));
        assertThat(AiAssessmentGenerator.validDraft(draft, 1, 0)).isFalse();
        q.setCorrectOptionIndex(0);
        assertThat(AiAssessmentGenerator.validDraft(draft, 1, 0)).isTrue();
        assertThat(AiAssessmentGenerator.validDraft(draft, 1, 1)).isFalse();
        q.setCorrectOptionIndex(4);
        assertThat(AiAssessmentGenerator.validDraft(draft, 1, 0)).isFalse();
    }
}
