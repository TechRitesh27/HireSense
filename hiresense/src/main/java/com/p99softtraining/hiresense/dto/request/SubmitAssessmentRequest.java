package com.p99softtraining.hiresense.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.util.Map;

@Getter
@Setter
public class SubmitAssessmentRequest {

    private Map<String, Integer> mcqAnswers;
    private String codeSubmission;
    private Map<String, String> codeSubmissions;
    private String codingLanguage;
    private Map<String,String> codingLanguages;
}
