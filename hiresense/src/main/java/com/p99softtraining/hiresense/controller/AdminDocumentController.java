package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.enums.DocumentType;
import com.p99softtraining.hiresense.service.CandidateDocumentService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasRole('COMPANY_ADMIN')")
@RequiredArgsConstructor
public class AdminDocumentController {

    private final CandidateDocumentService documentService;

    @GetMapping("/document-templates")
    public ResponseEntity<List<Map<String, Object>>> listTemplates() {
        return ResponseEntity.ok(documentService.listTemplates());
    }

    @PostMapping("/document-templates")
    public ResponseEntity<Map<String, Object>> createTemplate(@RequestBody CreateTemplateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.createCompanyTemplate(req.getDocType(), req.getName(), req.getDescription(), req.getBodyText(), req.getLogoData(), req.getLayoutJson()));
    }

    @PutMapping("/document-templates/{templateId}")
    public ResponseEntity<Map<String, Object>> updateTemplate(
            @PathVariable UUID templateId,
            @RequestBody CreateTemplateRequest req
    ) {
        return ResponseEntity.ok(documentService.updateCompanyTemplate(
                templateId, req.getDocType(), req.getName(), req.getDescription(), req.getBodyText(), req.getLogoData(), req.getLayoutJson()));
    }

    @DeleteMapping("/document-templates/{templateId}")
    public ResponseEntity<Void> deleteTemplate(@PathVariable UUID templateId) {
        documentService.deleteCompanyTemplate(templateId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/hiring-drives/{hiringDriveId}/documents/bulk")
    public ResponseEntity<Map<String, Object>> bulkCreateDocuments(
            @PathVariable UUID hiringDriveId,
            @RequestBody BulkCreateDocumentsRequest req,
            HttpServletRequest httpReq
    ) {
        String ip = httpReq.getHeader("X-Forwarded-For");
        if (ip == null || ip.isBlank()) ip = httpReq.getRemoteAddr();
        String ua = httpReq.getHeader("User-Agent");
        return ResponseEntity.status(HttpStatus.CREATED).body(documentService.bulkCreateDocuments(
                hiringDriveId, req.getCandidateIds(), req.getTemplateId(), req.getDocType(),
                req.getTitle(), req.getBodyText(), req.getTerms(), req.getLogoData(), req.getLayoutJson(),
                req.getDesignatedSignerId(), req.isSignAndSend(), req.getSignerName(), req.getSignerTitle(), req.getSignatureData(), ip, ua));
    }

    @GetMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/documents")
    public ResponseEntity<List<Map<String, Object>>> listCandidateDocuments(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(documentService.listDriveCandidateDocuments(hiringDriveId, candidateId));
    }

    @PostMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/documents/ai-draft")
    public ResponseEntity<Map<String, String>> aiDraft(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @RequestBody AiDraftRequest req
    ) {
        return ResponseEntity.ok(documentService.draftWithAi(
                hiringDriveId, candidateId, req.getTemplateId(), req.getDocType(), req.getTerms(), req.getCustomInstructions()));
    }

    @PostMapping("/hiring-drives/{hiringDriveId}/candidates/{candidateId}/documents")
    public ResponseEntity<Map<String, Object>> createDocument(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID candidateId,
            @RequestBody CreateDocumentRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(documentService.createDocument(
                hiringDriveId, candidateId, req.getTemplateId(), req.getDocType(),
                req.getTitle(), req.getBodyText(), req.getTerms(), req.getExpiresAt(), req.getDesignatedSignerId()));
    }

    @PostMapping("/hiring-drives/{hiringDriveId}/documents/{documentId}/sign-and-send")
    public ResponseEntity<Map<String, Object>> signAndSend(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID documentId,
            @RequestBody SignDocumentRequest req,
            HttpServletRequest httpReq
    ) {
        String ip = httpReq.getHeader("X-Forwarded-For");
        if (ip == null || ip.isBlank()) ip = httpReq.getRemoteAddr();
        String ua = httpReq.getHeader("User-Agent");
        return ResponseEntity.ok(documentService.companySignAndSend(
                hiringDriveId, documentId, req.getSignerName(), req.getSignerTitle(), req.getSignatureData(), ip, ua));
    }

    @GetMapping("/hiring-drives/{hiringDriveId}/documents/{documentId}/pdf")
    public ResponseEntity<byte[]> downloadPdf(
            @PathVariable UUID hiringDriveId,
            @PathVariable UUID documentId
    ) {
        byte[] pdf = documentService.renderPdfForAdmin(hiringDriveId, documentId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"document-" + documentId + ".pdf\"")
                .body(pdf);
    }

    @Data
    public static class CreateTemplateRequest {
        private DocumentType docType;
        private String name;
        private String description;
        private String bodyText;
        private String logoData;
        private String layoutJson;
    }

    @Data
    public static class BulkCreateDocumentsRequest {
        private List<UUID> candidateIds;
        private UUID templateId;
        private DocumentType docType;
        private String title;
        private String bodyText;
        private Map<String, String> terms;
        private String logoData;
        private String layoutJson;
        private UUID designatedSignerId;
        private boolean signAndSend;
        private String signerName;
        private String signerTitle;
        private String signatureData;
    }

    @Data
    public static class AiDraftRequest {
        private UUID templateId;
        private DocumentType docType;
        private Map<String, String> terms;
        private String customInstructions;
    }

    @Data
    public static class CreateDocumentRequest {
        private UUID templateId;
        private DocumentType docType;
        private String title;
        private String bodyText;
        private Map<String, String> terms;
        private LocalDateTime expiresAt;
        private UUID designatedSignerId;
    }

    @Data
    public static class SignDocumentRequest {
        private String signerName;
        private String signerTitle;
        private String signatureData;
    }
}
