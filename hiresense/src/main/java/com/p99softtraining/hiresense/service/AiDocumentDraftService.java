package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.enums.DocumentType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiDocumentDraftService {

    private final ChatClient chatClient;

    public String draftDocumentBody(
            DocumentType docType,
            String companyName,
            String candidateName,
            String roleTitle,
            Map<String, String> terms,
            String templateBody,
            String customInstructions
    ) {
        String mergedTemplate = applyMergeFields(templateBody, companyName, candidateName, roleTitle, terms);

        String systemPrompt =
                "You are an expert HR & employment documentation specialist. " +
                "Draft a clean, professional, legally sound plain-text business letter (no markdown # or ** symbols) " +
                "for the requested document type using the exact company, candidate, and compensation/schedule details provided. " +
                "Organize with numbered sections (1., 2., 3...) and clear paragraphs. Keep it concise, warm, and ready for e-signature.";

        StringBuilder userPrompt = new StringBuilder();
        userPrompt.append("Document Type: ").append(docType.name()).append("\n");
        userPrompt.append("Company: ").append(companyName).append("\n");
        userPrompt.append("Candidate: ").append(candidateName).append("\n");
        userPrompt.append("Role / Position: ").append(roleTitle).append("\n");
        if (terms != null && !terms.isEmpty()) {
            userPrompt.append("Terms & Details:\n");
            terms.forEach((k, v) -> {
                if (v != null && !v.isBlank()) {
                    userPrompt.append("- ").append(k).append(": ").append(v.strip()).append("\n");
                }
            });
        }
        if (customInstructions != null && !customInstructions.isBlank()) {
            userPrompt.append("Additional HR Clauses / Instructions: ").append(customInstructions.strip()).append("\n");
        }
        if (mergedTemplate != null && !mergedTemplate.isBlank()) {
            userPrompt.append("\nReference Base Template:\n").append(mergedTemplate);
        }

        try {
            String generated = chatClient.prompt()
                    .system(systemPrompt)
                    .user(userPrompt.toString())
                    .call()
                    .content();
            if (generated != null && !generated.isBlank()) {
                return generated.strip();
            }
        } catch (Exception ex) {
            log.warn("AI document drafting unavailable ({}); returning merged template.", ex.getMessage());
        }

        if (mergedTemplate != null && !mergedTemplate.isBlank()) {
            if (customInstructions != null && !customInstructions.isBlank()) {
                return mergedTemplate + "\n\nAdditional Terms:\n" + customInstructions.strip();
            }
            return mergedTemplate;
        }
        return "Dear " + candidateName + ",\n\nPlease review the terms for " + roleTitle + " at " + companyName + ".";
    }

    public String applyMergeFields(
            String template,
            String companyName,
            String candidateName,
            String roleTitle,
            Map<String, String> terms
    ) {
        if (template == null) return "";
        String out = template
                .replace("{{companyName}}", safe(companyName, "Company"))
                .replace("{{candidateName}}", safe(candidateName, "Candidate"))
                .replace("{{roleTitle}}", safe(roleTitle, "Role"));
        if (terms != null) {
            for (Map.Entry<String, String> entry : terms.entrySet()) {
                if (entry.getKey() != null && !entry.getKey().isBlank() && entry.getValue() != null && !entry.getValue().isBlank()) {
                    out = out.replace("{{" + entry.getKey().trim() + "}}", entry.getValue().strip());
                }
            }
            out = out
                    .replace("{{compensationCtc}}", safe(terms.get("compensationCtc"), "As discussed"))
                    .replace("{{joiningDate}}", safe(terms.get("joiningDate"), "To be confirmed"))
                    .replace("{{workLocation}}", safe(terms.get("workLocation"), "Hybrid / Office"))
                    .replace("{{reportingManager}}", safe(terms.get("reportingManager"), "Hiring Manager"))
                    .replace("{{probationMonths}}", safe(terms.get("probationMonths"), "6"))
                    .replace("{{offerExpiryDate}}", safe(terms.get("offerExpiryDate"), "7 days from issue"));
        }
        return out;
    }

    private String safe(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.strip() : fallback;
    }
}
