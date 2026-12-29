package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.CodingChallenge;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import static org.assertj.core.api.Assertions.assertThat;

class CodingRunnerTest {
    @Test
    @EnabledIfSystemProperty(named="coding.docker",matches="true")
    void runsGeneratedFunctions() {
        var p = new CodingChallenge();
        p.setSignature("TARGET");
        p.setMethodName("priceGap");
        var runner = new CodeRunnerService();
        for (String lang : CodingProblems.LANGUAGES) {
            var a = new CodingProblems.Answer(p,lang,"return numbers[1] - target;");
            var result = runner.run(lang,CodingProblems.source(a),"10 15 1\n9");
            assertThat(result).as(lang).containsEntry("output","6").containsEntry("success",true);
        }
    }
    @Test
    @EnabledIfSystemProperty(named="coding.docker",matches="true")
    void alternativeApproachesAreScoredByResultsAndNotCompilerMessages() {
        var p = new CodingChallenge();
        p.setSignature("ARRAY");
        p.setMethodName("largest");
        p.setTestCases(java.util.List.of(
                new com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.TestCase("3 2 9","9",false),
                new com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.TestCase("-5 -7 -6","-5",true)));
        var judge = new CodingReviewService(new CodeRunnerService(),null);
        for (String code : java.util.List.of("return max(numbers)",
                "print('debug', file=sys.stderr)\nreturn sorted(numbers)[-1]")) {
            var report = judge.review(new CodingProblems.Answer(p,"python",code),false);
            assertThat(report.correctness()).isEqualTo(100);
        }
        var partial = judge.review(new CodingProblems.Answer(p,"python","return max(0,max(numbers))"),false);
        assertThat(partial.correctness()).isEqualTo(50);
    }
}
