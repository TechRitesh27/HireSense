package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class SaveAssessmentRequest {

    @NotBlank(message = "Assessment title is required")
    private String title;

    @Min(5)
    private Integer durationMinutes = 30;

    private List<McqQuestion> mcqs;

    private CodingChallenge codingChallenge;

    private List<CodingChallenge> codingChallenges;

    @Getter
    @Setter
    public static class McqQuestion {
        private String id;
        private String question;
        private List<String> options;
        private Integer correctOptionIndex;
    }

    public record TestCase(String input, String expected, boolean hidden) {}

    @Getter
    @Setter
    public static class CodingChallenge {
        private String id;
        private String title;
        private String prompt;
        private String defaultLanguage;
        private String starterCode;
        private String methodName;
        private String signature;
        private String approachGuide;
        private List<TestCase> testCases;
    }
}
