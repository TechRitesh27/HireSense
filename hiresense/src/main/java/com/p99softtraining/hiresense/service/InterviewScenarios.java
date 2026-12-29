package com.p99softtraining.hiresense.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Local alternatives when the model repeats a prompt or fails. */
final class InterviewScenarios {
    private InterviewScenarios() {}

    static String pick(String topic, String difficulty, List<String> history) {
        return options(topic, difficulty).stream()
                .filter(q -> !AiInterviewerEngineService.isDuplicateQuestion(q, history))
                .findFirst().orElse("");
    }

    static List<String> options(String topic, String difficulty) {
        var situations = List.of(
                "A change involving %s breaks a previously working feature.",
                "Two teams disagree on how to use %s for a new requirement.",
                "A customer reports an intermittent problem involving %s.",
                "A teammate wants to replace %s with a different approach.",
                "A release involving %s behaves differently in two environments.",
                "An important workflow using %s takes twice as long as expected.",
                "A team adopting %s has very little documentation.",
                "A dependency used with %s will soon lose support.",
                "A test involving %s fails only when run with other tests.",
                "A new integration with %s needs to handle unexpected input.");
        var probes = switch (difficulty == null ? "" : difficulty) {
            case "EASY" -> List.of("What would you check first?", "What information would you ask for?",
                    "How would you explain the issue to a teammate?", "What simple test could help?",
                    "How would you know the issue was resolved?");
            case "HARD" -> List.of("How would you limit the impact without pausing ongoing work?",
                    "What evidence would make you abandon your preferred solution?",
                    "How would you plan a reversible rollout across multiple teams?",
                    "Which trade-off would you make under a tight resource budget?",
                    "How would you detect a silent failure after the change?");
            default -> List.of("How would you narrow down the cause?", "What would you measure before making a decision?",
                    "How would you test your proposed solution?", "Which risk would you address first and why?",
                    "How would you compare two possible solutions?");
        };
        var scenarios = new ArrayList<>(situations);
        var questions = new ArrayList<String>();
        Collections.shuffle(scenarios);
        var prompts = new ArrayList<>(probes);
        Collections.shuffle(prompts);
        for (int i = 0; i < prompts.size(); i++) {
            for (int j = 0; j < scenarios.size(); j++) {
                questions.add(scenarios.get(j).formatted(topic) + " " + prompts.get((i + j) % prompts.size()));
            }
        }
        return questions;
    }
}
