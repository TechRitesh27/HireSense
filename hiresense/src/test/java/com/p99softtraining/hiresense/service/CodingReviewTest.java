package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.*;
import com.p99softtraining.hiresense.dto.request.SubmitAssessmentRequest;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class CodingReviewTest {
    private CodingChallenge question() {
        var p = new CodingChallenge();
        p.setId("one"); p.setSignature("NUMBER"); p.setMethodName("doubleValue");
        p.setTitle("Double"); p.setPrompt("Return twice the number.");
        p.setApproachGuide("Private rubric");
        p.setTestCases(List.of(new TestCase("2","4",false),new TestCase("4321","8642",true)));
        return p;
    }

    @Test void candidateReceivesOnlyExamplesAndNoReviewerNotes() throws Exception {
        var p = question();
        CodingProblems.validate(List.of(p));
        String json = new ObjectMapper().writeValueAsString(CodingProblems.visible(p));
        assertThat(json).contains("doubleValue","hiddenCount","javascript","python","cpp","java")
                .doesNotContain("4321","8642","Private rubric","testCases");
    }

    @Test void eachChallengeHasACompleteValidatedSuite() {
        for (var p : CodingBank.sample(6,"java")) {
            CodingProblems.validate(List.of(p));
            assertThat(CodingProblems.visible(p).examples()).hasSize(2);
            assertThat(CodingProblems.visible(p).hiddenCount()).isEqualTo(4);
        }
        var p = question();
        p.setTestCases(List.of(new TestCase("7","14",false),new TestCase("7","15",true)));
        assertThatIllegalArgumentException().isThrownBy(() -> CodingProblems.validate(List.of(p)));
    }

    @Test void partialCreditIncludesHiddenFailuresAndSurvivesUnavailableAi() {
        var runner = mock(CodeRunnerService.class);
        var review = new CodingReviewService(runner,null);
        var a = new CodingProblems.Answer(question(),"python","return 4");
        when(runner.run(eq("python"),anyString(),anyString())).thenReturn(Map.of("success",true,"output","4"));
        var report = review.review(a,true);
        assertThat(report.correctness()).isEqualTo(50);
        assertThat(report.results().getLast().hidden()).isTrue();
        assertThat(report.approach()).isNull();
        when(runner.run(anyString(),anyString(),anyString())).thenReturn(Map.of("unavailable",true));
        assertThat(review.review(a,false).correctness()).isNull();
    }

    @Test void snapshotPreservesOriginalCasesAndPerProblemLanguages() throws Exception {
        var second = question();
        second.setId("two");
        var request = new SubmitAssessmentRequest();
        request.setCodingLanguages(Map.of("one","python","two","cpp"));
        request.setCodeSubmissions(Map.of("one","return number*2","two","return number + number;"));
        var snapshot = CodingReviewService.capture(List.of(question(),second),List.of(),request);
        var mapper = new ObjectMapper();
        String json = mapper.writeValueAsString(snapshot);
        second.setTestCases(List.of());
        var saved = mapper.readValue(json,CodingReviewService.Snapshot.class);
        assertThat(saved.answers()).extracting(CodingProblems.Answer::language).containsExactly("python","cpp");
        assertThat(saved.answers().getLast().problem().getTestCases()).hasSize(2);
    }
}
