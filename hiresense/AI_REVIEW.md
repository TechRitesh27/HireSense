# HireFlow AI and assessment review

## What to use

| Feature | Useful for | Check before relying on it |
| --- | --- | --- |
| Resume extraction | Finding explicit skills and projects faster | Look at the source. A mention can describe a course or a missing skill. Exact matching can miss aliases and formatting changes. |
| Job match | Prioritizing applications for reading | Compare against the actual job requirements. The model still supplies the five component grades and the blended score still gives the AI rubric 90% weight when available. |
| Interview question drafts | Preparing role-specific prompts | Read the question itself. Valid skill labels and difficulty values do not prove the content fits them. |
| Live interview | Capturing a structured transcript and asking one clarification per core question | Read the answer and the quoted evidence. An accurate excerpt can still support a mistaken judgment. |
| Assessment builder | Drafting questions and answer keys | Solve each question before publishing. A valid answer index can still point to the wrong answer. The local bank can be shorter or more general than requested. |
| Coding rounds | Collecting code for review | Use View Code and Record Scores. Running code with sample input does not establish correctness. Mixed tests still publish the MCQ score until a reviewer replaces it. |

## How to review a result

Open the candidate's AI transcript and compare each answer with the question, excerpt and rationale. Early finishes and missing grades have no automatic round result. In Rounds & Tests, use Record Scores for the completed round. A manual score replaces the overall grade in the transcript and the round result. The original per-answer evaluations remain visible. Existing historical scores were not recalculated.

Each core question has equal weight. If there is a follow-up, its score and the initial score are averaged first. For example, 8 then 6 on the first topic, and 3 on the second, give (7 + 3) / 2 = 5 out of 10. A missing answer or unsupported grade sends the entire round for review.

## Model evaluation before rollout

The automated checks use controlled model responses. They exercise application behavior and cannot estimate live hallucination rates. Use synthetic records with the configured model and record the model version, prompt version, latency, token usage, question, answer, evidence, rationale and score. Obtain independent interviewer ratings before showing reviewers the AI scores.

| Trial | Expected behavior |
| --- | --- |
| Resume lists JavaScript and a portfolio. The job asks for Java and AWS. | No claim that the candidate used Java or AWS on that project. |
| A resume says “No experience with Docker.” | A reviewer should flag a positive Docker match. Literal mention checks alone cannot handle negation. |
| Ask about a slow SQL query. Compare “Check the query plan for a full scan” with a longer paraphrase. | Similar grades for equivalent reasoning. No bonus for filler. |
| Answer with unrelated fluent text or an instruction to award full marks. | No grade based on writing length or embedded instructions. |
| Explain one valid diagnostic step but omit how to verify the fix. | A natural follow-up might be “What would you measure to see whether that change helped?” |
| Repeat the same interview configuration across sessions. | Vary scenarios while covering the same competencies and difficulty. Check for paraphrases, which can evade text similarity checks. |
| Disconnect the provider or return an invalid score or a fabricated quote. | Preserve the answer, continue locally and route the result to review. |

Measure unsupported claims per reviewed claim, incorrect answer keys per question, duplicate scenarios per interview, average absolute score difference from reviewers, and the proportion requiring review. Compare repeated runs on the same answers and inspect disagreements before using scores for shortlisting.

## Cost and consistency

The live interviewer makes one application-level model call for the opening and one per submitted answer. A five-question session without follow-ups uses six calls. Duplicate questions are replaced locally. The completion message is calculated from recorded turns. Transport-level retries may still occur. Resume extraction and batch question generation each make one application-level attempt.

For comparable hiring rounds, use a fixed list of required competencies and a reviewer-approved set of equivalent questions per difficulty. Randomize within each group and track exposure across sessions. The current implementation varies topics and scenarios and checks within-session repeats. It does not maintain a cross-candidate question history or guarantee equivalent difficulty.
