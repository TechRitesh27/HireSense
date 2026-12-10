package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.service.CandidateDocumentService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/candidate/documents")
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateDocumentController {

    private final CandidateDocumentService documentService;

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listMyDocuments() {
        return ResponseEntity.ok(documentService.listMyDocuments());
    }

    @PostMapping("/{documentId}/sign")
    public ResponseEntity<Map<String, Object>> signDocument(
            @PathVariable UUID documentId,
            @RequestBody CandidateSignRequest req,
            HttpServletRequest httpReq
    ) {
        String ip = httpReq.getHeader("X-Forwarded-For");
        if (ip == null || ip.isBlank()) ip = httpReq.getRemoteAddr();
        String ua = httpReq.getHeader("User-Agent");
        return ResponseEntity.ok(documentService.candidateSign(
                documentId, req.getSignerName(), req.getSignatureData(), ip, ua));
    }

    @PostMapping("/{documentId}/decline")
    public ResponseEntity<Map<String, Object>> declineDocument(
            @PathVariable UUID documentId,
            @RequestBody Map<String, String> body
    ) {
        return ResponseEntity.ok(documentService.candidateDecline(documentId, body != null ? body.get("reason") : null));
    }

    @GetMapping("/{documentId}/pdf")
    public ResponseEntity<byte[]> downloadPdf(@PathVariable UUID documentId) {
        byte[] pdf = documentService.renderPdfForCandidate(documentId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"document-" + documentId + ".pdf\"")
                .body(pdf);
    }

    @Data
    public static class CandidateSignRequest {
        private String signerName;
        private String signatureData;
    }
}
