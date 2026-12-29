package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiAssessmentGenerator {

    private final ChatClient chatClient;

    public SaveAssessmentRequest generate(
            String topics,
            String difficulty,
            int mcqCount,
            boolean includeCoding,
            String codingLanguage
    ) {
        return generate(topics, difficulty, mcqCount, includeCoding, includeCoding ? 1 : 0, codingLanguage);
    }

    public SaveAssessmentRequest generate(
            String topics,
            String difficulty,
            int mcqCount,
            boolean includeCoding,
            int codingCount,
            String codingLanguage
    ) {
        String safeTopics = (topics == null || topics.isBlank()) ? "OOP, DSA, OS, DBMS, Networking" : topics.trim();
        String safeDiff = (difficulty == null || difficulty.isBlank()) ? "MEDIUM" : difficulty.trim().toUpperCase();
        int boundedMcqs = Math.max(0, Math.min(mcqCount, 30));
        int boundedCoding = includeCoding ? Math.max(1, Math.min(codingCount, 5)) : 0;
        String lang = (codingLanguage == null || codingLanguage.isBlank()) ? "java" : codingLanguage.trim().toLowerCase();

        CodingProblems.language(lang);
        try {
            String variationSeed = UUID.randomUUID().toString().substring(0, 6);
            String prompt = String.format(
                    "Generate a technical assessment STRICTLY scoped ONLY to these topics: [%s] at %s difficulty (variation seed: %s). " +
                    "CRITICAL RULES:\n" +
                    "1. Every single MCQ and coding problem MUST be strictly about [%s] — do NOT include unrelated topics.\n" +
                    "2. Model question quality after top engineering platforms (LeetCode, HackerRank, GeeksforGeeks, InterviewBit): " +
                    "prefer practical scenarios, code-snippet output prediction, debugging, time/space trade-offs, and real edge cases over trivial textbook definitions.\n" +
                    "3. All %d MCQs must be completely unique and non-repetitive.\n" +
                    "Return JSON matching SaveAssessmentRequest with: " +
                    "'title' (string), 'durationMinutes' (int), " +
                    "'mcqs' array of %d distinct items (each with 'id', 'question', 'options' of exactly 4 strings, 'correctOptionIndex' 0..3), " +
                    "and 'codingChallenges' (%s). Do not wrap in markdown.",
                    safeTopics,
                    safeDiff,
                    variationSeed,
                    safeTopics,
                    boundedMcqs,
                    boundedMcqs,
                    boundedCoding > 0
                            ? "array of " + boundedCoding + " distinct coding problems strictly aligned with [" + safeTopics + "], each with 'id', 'title', 'prompt' (clear problem statement with Input/Output examples and constraints), 'defaultLanguage': '" + lang + "', 'methodName' (descriptive lower camel case, never a reserved word), " +
                                "'signature' (choose ARRAY for int[] numbers, TARGET for int[] numbers and int target, TEXT for ASCII text, or NUMBER for int number). " +
                                "Every function returns one signed 32-bit integer. Give constraints and exact return semantics, no stdin parsing in prompt. " +
                                "Include 'approachGuide' for reviewers with optimal complexity and alternative trade-offs, and 'testCases' with 2 examples and 4 distinct hidden edge cases. " +
                                "Each case has 'input' string (space separated numbers on one line, target on second line, or one line of text or one integer), 'expected' integer as a string, 'hidden' boolean. Check every result. Never reveal hidden cases in the prompt."
                            : "[]"
            );
            SaveAssessmentRequest aiResult = chatClient.prompt()
                    .system("You are a principal technical interviewer crafting LeetCode/HackerRank/InterviewBit-caliber assessments. " +
                            "Stay 100% on the requested topics and return valid JSON only.")
                    .user(prompt)
                    .call()
                    .entity(SaveAssessmentRequest.class);

            if (validDraft(aiResult, boundedMcqs, boundedCoding)) {
                if (aiResult.getMcqs() != null) {
                    aiResult.setMcqs(new ArrayList<>(aiResult.getMcqs()));
                    Collections.shuffle(aiResult.getMcqs());
                }
                aiResult.setCodingChallenge(boundedCoding > 0 ? aiResult.getCodingChallenges().get(0) : null);
                normalizeIds(aiResult);
                return aiResult;
            }
        } catch (Exception ex) {
            log.warn("LLM assessment generation unavailable ({}); using curated topic bank fallback.", ex.getClass().getSimpleName());
        }

        return generateDeterministic(safeTopics, safeDiff, boundedMcqs, boundedCoding, lang);
    }

    static boolean validDraft(SaveAssessmentRequest draft, int mcqs, int coding) {
        if (draft == null || draft.getTitle() == null || draft.getTitle().isBlank()
                || draft.getDurationMinutes() == null || draft.getDurationMinutes() < 5) return false;
        var questions = draft.getMcqs() == null ? List.<SaveAssessmentRequest.McqQuestion>of() : draft.getMcqs();
        var challenges = draft.getCodingChallenges() == null ? List.<SaveAssessmentRequest.CodingChallenge>of() : draft.getCodingChallenges();
        if (questions.size() != mcqs || challenges.size() != coding) return false;
        try {
            CodingProblems.validate(challenges);
            for (var p : challenges) {
                int open = CodingProblems.visible(p).examples().size();
                if (!CodingProblems.structured(p) || open < 2 || CodingProblems.cases(p).size() - open < 4
                        || p.getApproachGuide() == null || p.getApproachGuide().isBlank()) return false;
            }
        } catch (IllegalArgumentException ex) { return false; }
        Set<String> seen = new LinkedHashSet<>();
        for (var q : questions) {
            if (q == null || q.getQuestion() == null || q.getQuestion().isBlank()
                    || !seen.add(q.getQuestion().strip().toLowerCase(java.util.Locale.ROOT))
                    || q.getCorrectOptionIndex() == null || q.getCorrectOptionIndex() < 0 || q.getCorrectOptionIndex() >= 4
                    || q.getOptions() == null || q.getOptions().size() != 4
                    || q.getOptions().stream().anyMatch(o -> o == null || o.isBlank())
                    || q.getOptions().stream().map(String::strip).distinct().count() != 4) return false;
        }
        for (var c : challenges) {
            if (c == null || c.getTitle() == null || c.getTitle().isBlank()
                    || c.getPrompt() == null || c.getPrompt().isBlank()
                    || !seen.add(c.getPrompt().strip().toLowerCase(java.util.Locale.ROOT))) return false;
        }
        return true;
    }

    private void normalizeIds(SaveAssessmentRequest req) {
        if (req.getMcqs() != null) {
            for (int i = 0; i < req.getMcqs().size(); i++) {
                SaveAssessmentRequest.McqQuestion q = req.getMcqs().get(i);
                q.setId("q" + (i + 1) + "_" + UUID.randomUUID().toString().substring(0, 4));
            }
        }
        if (req.getCodingChallenges() != null) {
            for (int i = 0; i < req.getCodingChallenges().size(); i++) {
                SaveAssessmentRequest.CodingChallenge cc = req.getCodingChallenges().get(i);
                cc.setId("c" + (i + 1) + "_" + UUID.randomUUID().toString().substring(0, 4));
            }
            if (req.getCodingChallenge() == null && !req.getCodingChallenges().isEmpty()) {
                req.setCodingChallenge(req.getCodingChallenges().get(0));
            }
        }
    }

    private SaveAssessmentRequest generateDeterministic(
            String topics,
            String difficulty,
            int mcqCount,
            int codingCount,
            String lang
    ) {
        String lower = topics.toLowerCase();
        List<SaveAssessmentRequest.McqQuestion> topicPool = new ArrayList<>();
        List<SaveAssessmentRequest.McqQuestion> allBank = new ArrayList<>();

        List<SaveAssessmentRequest.McqQuestion> oopJava = List.of(
                mcq("Which OOP principle allows a subclass to provide a specific implementation of a method already defined in its parent class?",
                        List.of("Encapsulation", "Method Overriding (Runtime Polymorphism)", "Abstraction", "Composition"), 1),
                mcq("Which keyword prevents a class from being inherited in Java?",
                        List.of("static", "abstract", "final", "private"), 2),
                mcq("What is the key difference between an abstract class and an interface in Java 8+?",
                        List.of("Interfaces cannot have any methods", "Abstract classes can hold mutable instance fields, while interfaces define contracts", "Abstract classes support multiple inheritance", "Interfaces cannot have default methods"), 1),
                mcq("Which Java collection guarantees insertion order and allows duplicate elements?",
                        List.of("HashSet", "TreeSet", "ArrayList", "HashMap"), 2),
                mcq("What does the 'volatile' keyword guarantee in Java?",
                        List.of("Atomicity of compound operations like count++", "Visibility of variable updates across threads", "Mutual exclusion lock", "Immutability of the object"), 1),
                mcq("In Java, if you override equals() without overriding hashCode(), what breaks?",
                        List.of("List.sort() throws ClassCastException", "Hash-based collections (HashMap/HashSet) may fail to find equal keys", "Garbage collection stops", "String concatenation fails"), 1),
                mcq("What happens when an unchecked RuntimeException is thrown in a Java method without a try-catch block?",
                        List.of("Compilation fails unless declared with throws", "It propagates up the call stack until caught or terminates the thread", "It is silently ignored by the JVM", "It automatically converts to null"), 1),
                mcq("Which stream operation in Java 8+ is terminal and triggers execution of the pipeline?",
                        List.of("filter()", "map()", "collect()", "sorted()"), 2)
        );

        List<SaveAssessmentRequest.McqQuestion> dsa = List.of(
                mcq("What is the average-case time complexity of searching an element in a balanced Binary Search Tree (BST)?",
                        List.of("O(1)", "O(log n)", "O(n)", "O(n log n)"), 1),
                mcq("Which data structure is used internally for Breadth-First Search (BFS) traversal of a graph?",
                        List.of("Stack", "Queue", "Priority Queue", "Hash Table"), 1),
                mcq("Which sorting algorithm has O(n log n) worst-case time complexity and does not require recursion stack beyond O(1) if implemented bottom-up?",
                        List.of("Quick Sort", "Bubble Sort", "Heap Sort", "Insertion Sort"), 2),
                mcq("What is the average time complexity of looking up a key in a Hash Table?",
                        List.of("O(1)", "O(log n)", "O(n)", "O(n^2)"), 0),
                mcq("Which data structure is best suited for implementing an Undo feature in a text editor?",
                        List.of("Queue", "Stack", "Binary Tree", "Graph"), 1)
        );

        List<SaveAssessmentRequest.McqQuestion> os = List.of(
                mcq("Which of the following is NOT one of the four Coffman conditions required for a deadlock?",
                        List.of("Mutual Exclusion", "Hold and Wait", "Preemption Allowed", "Circular Wait"), 2),
                mcq("What is thrashing in an operating system?",
                        List.of("CPU running at 100% idle", "Excessive paging causing very low CPU utilization", "Disk defragmentation", "Deadlock between two threads"), 1),
                mcq("What is the primary difference between a process and a thread?",
                        List.of("Processes share heap memory by default", "Threads within the same process share memory space while processes have isolated address spaces", "Threads cannot run concurrently", "Processes have lower context-switch overhead than threads"), 1),
                mcq("Which CPU scheduling algorithm can cause starvation of long-running processes?",
                        List.of("Round Robin", "First Come First Serve (FCFS)", "Shortest Job First (SJF)", "FIFO"), 2)
        );

        List<SaveAssessmentRequest.McqQuestion> dbms = List.of(
                mcq("Which normal form eliminates transitive dependencies among non-key attributes?",
                        List.of("1NF", "2NF", "3NF", "BCNF only"), 2),
                mcq("In ACID properties of a database transaction, what does Isolation guarantee?",
                        List.of("Data persists after crash", "Concurrent transactions do not interfere with each other", "All or nothing execution", "Schema constraints remain valid"), 1),
                mcq("Which SQL clause is used to filter aggregated groups produced by GROUP BY?",
                        List.of("WHERE", "HAVING", "ORDER BY", "DISTINCT"), 1),
                mcq("What is the primary purpose of a database index (e.g., B-Tree index)?",
                        List.of("Encrypt table rows", "Speed up data retrieval queries at the cost of extra write/storage overhead", "Enforce foreign keys automatically", "Compress column values"), 1),
                mcq("Which JOIN returns all rows from the left table and matching rows from the right table (NULL if no match)?",
                        List.of("INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"), 1)
        );

        List<SaveAssessmentRequest.McqQuestion> network = List.of(
                mcq("Which transport-layer protocol is connection-oriented and guarantees reliable, ordered delivery?",
                        List.of("UDP", "TCP", "ICMP", "ARP"), 1),
                mcq("Which HTTP status code indicates that a request conflicts with the current state of the server (e.g., duplicate entry)?",
                        List.of("400 Bad Request", "401 Unauthorized", "404 Not Found", "409 Conflict"), 3),
                mcq("Which HTTP method is idempotent and typically used to replace an entire resource?",
                        List.of("POST", "PUT", "PATCH", "CONNECT"), 1),
                mcq("What is the role of DNS in web communication?",
                        List.of("Encrypts HTTP traffic", "Resolves human-readable domain names to IP addresses", "Assigns MAC addresses", "Compresses response payloads"), 1)
        );

        List<SaveAssessmentRequest.McqQuestion> webFrontend = List.of(
                mcq("In JavaScript, what is the difference between '===' and '=='?",
                        List.of("No difference", "'===' checks both value and type without coercion, while '==' performs type coercion", "'==' is faster", "'===' only compares objects"), 1),
                mcq("In React, what is the primary purpose of the 'key' prop when rendering a list of elements?",
                        List.of("Styling each element", "Helping React identify which items changed, were added, or removed during reconciliation", "Passing data to child state", "Preventing CSS collisions"), 1),
                mcq("What does CSS Flexbox's 'justify-content' property control?",
                        List.of("Alignment along the main axis", "Font weight", "Element z-index", "Grid row height"), 0),
                mcq("Which React hook is used to perform side effects such as API calls after rendering?",
                        List.of("useState", "useEffect", "useRef", "useMemo"), 1)
        );

        List<SaveAssessmentRequest.McqQuestion> qaAndGeneral = List.of(
                mcq("Which design pattern ensures a class has only one instance and provides a global access point to it?",
                        List.of("Factory", "Singleton", "Observer", "Adapter"), 1),
                mcq("What is Regression Testing primarily used for?",
                        List.of("Testing UI colors only", "Verifying that recent code changes have not broken existing functionality", "Measuring network bandwidth", "Generating database schemas"), 1),
                mcq("In Git, what does 'git rebase' do compared to 'git merge'?",
                        List.of("Deletes the remote branch", "Reapplies commits from one branch onto the tip of another, creating a linear history", "Creates a zip backup", "Reverts all staged files"), 1),
                mcq("Which HTTP status code represents 'Unauthorized' (missing or invalid authentication)?",
                        List.of("200", "401", "403", "500"), 1)
        );

        if (lower.contains("oop") || lower.matches("(?s).*\\bjava\\b.*")) topicPool.addAll(oopJava);
        if (lower.contains("dsa") || lower.contains("algorithm") || lower.contains("data structure")) topicPool.addAll(dsa);
        if (lower.matches("(?s).*\\bos\\b.*") || lower.contains("operating")) topicPool.addAll(os);
        if (lower.contains("dbms") || lower.contains("sql") || lower.contains("database")) topicPool.addAll(dbms);
        if (lower.contains("network") || lower.contains("tcp") || lower.contains("http") || lower.contains("rest")) topicPool.addAll(network);
        if (lower.contains("react") || lower.contains("js") || lower.contains("javascript") || lower.contains("ui")
                || lower.contains("ux") || lower.contains("frontend") || lower.contains("html") || lower.contains("css")) {
            topicPool.addAll(webFrontend);
        }
        if (lower.contains("qa") || lower.contains("test") || lower.contains("git") || lower.contains("design")) {
            topicPool.addAll(qaAndGeneral);
        }

        allBank.addAll(oopJava);
        allBank.addAll(dsa);
        allBank.addAll(os);
        allBank.addAll(dbms);
        allBank.addAll(network);
        allBank.addAll(webFrontend);
        allBank.addAll(qaAndGeneral);

        Collections.shuffle(topicPool);
        Collections.shuffle(allBank);

        // Strictly scope to matched topics whenever topicPool is non-empty;
        // only fall back to general bank if none of the user's topics matched.
        List<SaveAssessmentRequest.McqQuestion> sourcePool = topicPool.isEmpty() ? allBank : topicPool;
        List<SaveAssessmentRequest.McqQuestion> uniquePool = new ArrayList<>();
        Set<String> seenQuestions = new LinkedHashSet<>();
        for (SaveAssessmentRequest.McqQuestion q : sourcePool) {
            if (seenQuestions.add(q.getQuestion())) {
                uniquePool.add(q);
            }
        }

        int finalCount = Math.min(mcqCount, uniquePool.size());
        List<SaveAssessmentRequest.McqQuestion> selected = new ArrayList<>();
        for (int i = 0; i < finalCount; i++) {
            SaveAssessmentRequest.McqQuestion base = uniquePool.get(i);
            SaveAssessmentRequest.McqQuestion copy = new SaveAssessmentRequest.McqQuestion();
            copy.setId("q" + (i + 1) + "_" + UUID.randomUUID().toString().substring(0, 4));
            copy.setQuestion(base.getQuestion());
            copy.setOptions(new ArrayList<>(base.getOptions()));
            copy.setCorrectOptionIndex(base.getCorrectOptionIndex());
            selected.add(copy);
        }

        SaveAssessmentRequest req = new SaveAssessmentRequest();
        req.setTitle((topicPool.isEmpty() && mcqCount > 0 ? "General practice" : topics) + " (question bank)");
        req.setDurationMinutes(Math.max(15, finalCount * 2 + codingCount * 25));
        req.setMcqs(selected);

        if (codingCount > 0) {
            var challenges = CodingBank.sample(codingCount, lang);
            req.setCodingChallenges(challenges);
            req.setCodingChallenge(challenges.get(0));
        }

        return req;
    }

    private SaveAssessmentRequest.McqQuestion mcq(String q, List<String> opts, int correct) {
        SaveAssessmentRequest.McqQuestion item = new SaveAssessmentRequest.McqQuestion();
        item.setQuestion(q);
        item.setOptions(opts);
        item.setCorrectOptionIndex(correct);
        return item;
    }
}
