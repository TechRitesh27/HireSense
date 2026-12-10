package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.CandidateDocument;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.DocumentSignature;
import com.p99softtraining.hiresense.entity.DocumentTemplate;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.DocumentStatus;
import com.p99softtraining.hiresense.enums.DocumentType;
import com.p99softtraining.hiresense.enums.Permission;
import com.p99softtraining.hiresense.enums.SignerRole;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CandidateDocumentRepository;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.DocumentSignatureRepository;
import com.p99softtraining.hiresense.repository.DocumentTemplateRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CandidateDocumentService {

    private final DocumentTemplateRepository templateRepository;
    private final CandidateDocumentRepository documentRepository;
    private final DocumentSignatureRepository signatureRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final UserRepository userRepository;
    private final SecurityService securityService;
    private final PermissionService permissionService;
    private final AiDocumentDraftService aiDocumentDraftService;
    private final DocumentPdfService documentPdfService;
    private final BgvService bgvService;
    private final EmailQueueService emailQueueService;
    private final ActivityLogService activityLogService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listTemplates() {
        Company company = securityService.getCurrentUserCompany();
        return templateRepository.findAvailableForCompany(company.getId()).stream()
                .map(this::templateToMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> createCompanyTemplate(DocumentType docType, String name, String description, String bodyText, String logoData, String layoutJson) {
        Company company = securityService.getCurrentUserCompany();
        DocumentTemplate t = new DocumentTemplate();
        t.setCompany(company);
        t.setDocType(docType != null ? docType : DocumentType.CUSTOM);
        t.setName(name.trim());
        t.setDescription(description);
        t.setBodyText(bodyText);
        t.setLogoData(logoData);
        t.setLayoutJson(layoutJson);
        t.setSystem(false);
        return templateToMap(templateRepository.save(t));
    }

    @Transactional
    public Map<String, Object> updateCompanyTemplate(UUID templateId, DocumentType docType, String name, String description, String bodyText, String logoData, String layoutJson) {
        Company company = securityService.getCurrentUserCompany();
        DocumentTemplate t = templateRepository.findById(templateId)
                .orElseThrow(() -> new ResourceNotFoundException("Template not found"));
        if (t.isSystem() || t.getCompany() == null || !t.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("System templates cannot be overwritten directly; save as a new company template.");
        }
        if (docType != null) t.setDocType(docType);
        if (name != null && !name.isBlank()) t.setName(name.trim());
        t.setDescription(description);
        if (bodyText != null) t.setBodyText(bodyText);
        t.setLogoData(logoData);
        t.setLayoutJson(layoutJson);
        return templateToMap(templateRepository.save(t));
    }

    @Transactional
    public void deleteCompanyTemplate(UUID templateId) {
        Company company = securityService.getCurrentUserCompany();
        DocumentTemplate t = templateRepository.findById(templateId)
                .orElseThrow(() -> new ResourceNotFoundException("Template not found"));
        if (t.isSystem() || t.getCompany() == null || !t.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("System templates cannot be deleted.");
        }
        templateRepository.delete(t);
    }

    @Transactional(readOnly = true)
    public Map<String, String> draftWithAi(
            UUID hiringDriveId,
            UUID candidateId,
            UUID templateId,
            DocumentType docType,
            Map<String, String> terms,
            String customInstructions
    ) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveDrive(hiringDriveId, company.getId());
        Candidate candidate = resolveCandidate(candidateId, hiringDriveId);
        String templateBody = "";
        if (templateId != null) {
            templateBody = templateRepository.findById(templateId)
                    .map(DocumentTemplate::getBodyText)
                    .orElse("");
        }
        DocumentType resolvedType = docType != null ? docType : DocumentType.OFFER_LETTER;
        String roleTitle = (terms != null && terms.get("roleTitle") != null && !terms.get("roleTitle").isBlank())
                ? terms.get("roleTitle")
                : drive.getTitle();
        String drafted = aiDocumentDraftService.draftDocumentBody(
                resolvedType,
                company.getName(),
                candidate.getFullName(),
                roleTitle,
                terms,
                templateBody,
                customInstructions
        );
        return Map.of("bodyText", drafted);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listDriveCandidateDocuments(UUID hiringDriveId, UUID candidateId) {
        Company company = securityService.getCurrentUserCompany();
        resolveDrive(hiringDriveId, company.getId());
        resolveCandidate(candidateId, hiringDriveId);
        return documentRepository.findByHiringDriveIdAndCandidateIdOrderByCreatedAtDesc(hiringDriveId, candidateId)
                .stream()
                .map(this::documentToMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> createDocument(
            UUID hiringDriveId,
            UUID candidateId,
            UUID templateId,
            DocumentType docType,
            String title,
            String bodyText,
            Map<String, String> terms,
            LocalDateTime expiresAt,
            UUID designatedSignerId
    ) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.DOCUMENTS_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveDrive(hiringDriveId, company.getId());
        Candidate candidate = resolveCandidate(candidateId, hiringDriveId);

        DocumentTemplate template = templateId != null
                ? templateRepository.findById(templateId).orElse(null)
                : null;
        User designatedSigner = resolveDesignatedSigner(designatedSignerId, company.getId());

        CandidateDocument doc = new CandidateDocument();
        doc.setCompany(company);
        doc.setHiringDrive(drive);
        doc.setCandidate(candidate);
        doc.setTemplate(template);
        doc.setDesignatedSigner(designatedSigner);
        doc.setDocType(docType != null ? docType : DocumentType.OFFER_LETTER);
        doc.setTitle(title != null && !title.isBlank() ? title.trim() : doc.getDocType().name().replace('_', ' '));
        doc.setBodyText(bodyText);
        doc.setTermsJson(writeJsonSafe(terms));
        doc.setLogoData(template != null ? template.getLogoData() : null);
        doc.setStatus(DocumentStatus.DRAFT);
        doc.setExpiresAt(expiresAt);
        return documentToMap(documentRepository.save(doc));
    }

    @Transactional
    public Map<String, Object> bulkCreateDocuments(
            UUID hiringDriveId,
            List<UUID> candidateIds,
            UUID templateId,
            DocumentType docType,
            String title,
            String bodyText,
            Map<String, String> terms,
            String logoData,
            String layoutJson,
            UUID designatedSignerId,
            boolean signAndSend,
            String signerName,
            String signerTitle,
            String signatureData,
            String ipAddress,
            String userAgent
    ) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.DOCUMENTS_MANAGE);
        Company company = securityService.getCurrentUserCompany();
        HiringDrive drive = resolveDrive(hiringDriveId, company.getId());
        User designatedSigner = resolveDesignatedSigner(designatedSignerId, company.getId());
        DocumentTemplate template = templateId != null
                ? templateRepository.findById(templateId).orElse(null)
                : null;
        String resolvedLogo = (logoData != null && !logoData.isBlank())
                ? logoData
                : (template != null ? template.getLogoData() : null);
        String resolvedLayout = (layoutJson != null && !layoutJson.isBlank())
                ? layoutJson
                : (template != null ? template.getLayoutJson() : null);
        String resolvedBody = (bodyText != null && !bodyText.isBlank())
                ? bodyText
                : (template != null ? template.getBodyText() : "");
        DocumentType resolvedType = docType != null
                ? docType
                : (template != null ? template.getDocType() : DocumentType.OFFER_LETTER);
        String resolvedTitle = (title != null && !title.isBlank())
                ? title.trim()
                : (template != null ? template.getName() : resolvedType.name().replace('_', ' '));
        String roleTitle = (terms != null && terms.get("roleTitle") != null && !terms.get("roleTitle").isBlank())
                ? terms.get("roleTitle")
                : drive.getTitle();

        int createdCount = 0;
        int sentCount = 0;
        List<Map<String, Object>> docs = new java.util.ArrayList<>();

        for (UUID candId : candidateIds) {
            Candidate candidate = resolveCandidate(candId, hiringDriveId);
            String mergedBody = aiDocumentDraftService.applyMergeFields(
                    resolvedBody, company.getName(), candidate.getFullName(), roleTitle, terms)
                    .replace("{{candidateEmail}}", candidate.getEmail() != null ? candidate.getEmail() : "");
            String mergedLayout = resolvedLayout != null
                    ? aiDocumentDraftService.applyMergeFields(
                            resolvedLayout, company.getName(), candidate.getFullName(), roleTitle, terms)
                            .replace("{{candidateEmail}}", candidate.getEmail() != null ? candidate.getEmail() : "")
                    : null;

            CandidateDocument doc = new CandidateDocument();
            doc.setCompany(company);
            doc.setHiringDrive(drive);
            doc.setCandidate(candidate);
            doc.setTemplate(template);
            doc.setDesignatedSigner(designatedSigner);
            doc.setDocType(resolvedType);
            doc.setTitle(resolvedTitle);
            doc.setBodyText(mergedBody);
            doc.setTermsJson(writeJsonSafe(terms));
            doc.setLogoData(resolvedLogo);
            doc.setLayoutJson(mergedLayout);
            doc.setStatus(DocumentStatus.DRAFT);
            CandidateDocument saved = documentRepository.save(doc);
            createdCount++;

            if (signAndSend && signatureData != null && !signatureData.isBlank()) {
                docs.add(companySignAndSend(hiringDriveId, saved.getId(), signerName, signerTitle, signatureData, ipAddress, userAgent));
                sentCount++;
            } else {
                docs.add(documentToMap(saved));
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("createdCount", createdCount);
        summary.put("sentCount", sentCount);
        summary.put("documents", docs);
        return summary;
    }

    @Transactional
    public Map<String, Object> companySignAndSend(
            UUID hiringDriveId,
            UUID documentId,
            String signerName,
            String signerTitle,
            String signatureData,
            String ipAddress,
            String userAgent
    ) {
        Company company = securityService.getCurrentUserCompany();
        User admin = securityService.getCurrentUser();
        permissionService.requirePermission(admin, Permission.DOCUMENTS_SIGN);

        CandidateDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.getCompany().getId().equals(company.getId())
                || !doc.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new AccessDeniedException("Access denied");
        }
        if (doc.getDesignatedSigner() != null && !doc.getDesignatedSigner().getId().equals(admin.getId())) {
            throw new AccessDeniedException(
                    "This document is designated to be signed by " + doc.getDesignatedSigner().getFullName() + ".");
        }
        if (doc.getStatus() == DocumentStatus.COMPLETED) {
            throw new IllegalStateException("Document is already signed by both parties.");
        }

        String hash = sha256(doc.getTitle() + "\n" + doc.getBodyText());
        doc.setContentSha256(hash);
        doc.setStatus(DocumentStatus.SENT_TO_CANDIDATE);
        documentRepository.save(doc);

        String verifiedTitle = (admin.getJobTitle() != null && !admin.getJobTitle().isBlank())
                ? admin.getJobTitle().trim()
                : (admin.getCompanyRole() != null ? admin.getCompanyRole().getName() : "Authorized Signatory");

        DocumentSignature sig = signatureRepository
                .findByDocumentIdAndSignerRole(doc.getId(), SignerRole.COMPANY)
                .orElseGet(DocumentSignature::new);
        sig.setDocument(doc);
        sig.setSignerRole(SignerRole.COMPANY);
        sig.setSignerUserId(admin.getId());
        // Verified identity locked to authenticated user — never client-spoofed
        sig.setSignerName(admin.getFullName());
        sig.setSignerEmail(admin.getEmail());
        sig.setSignerTitle(verifiedTitle);
        sig.setSignatureData(signatureData);
        sig.setDocumentSha256(hash);
        sig.setIpAddress(ipAddress);
        sig.setUserAgent(userAgent);
        sig.setSignedAt(LocalDateTime.now());
        signatureRepository.save(sig);

        Candidate candidate = doc.getCandidate();
        if (candidate.getEmail() != null && !candidate.getEmail().isBlank()) {
            emailQueueService.enqueueHiringEmail(
                    candidate.getId(),
                    candidate.getEmail(),
                    candidate.getFullName(),
                    doc.getTitle() + " from " + company.getName() + " — Action Required",
                    "Hi " + candidate.getFullName() + ",\n\n" +
                            company.getName() + " has issued and signed your \"" + doc.getTitle() + "\" for " +
                            doc.getHiringDrive().getTitle() + ".\n\n" +
                            "Please log in to your Candidate Portal → Offers & Documents to review and electronically sign the document.\n\n" +
                            "Best regards,\n" + company.getName() + " Hiring Team"
            );
        }
        activityLogService.record(company, admin, "DOCUMENTS", "DOCUMENT_COMPANY_SIGNED", "DOCUMENT", doc.getId().toString(),
                "Signed & sent '" + doc.getTitle() + "' to " + candidate.getEmail(), ipAddress);
        return documentToMap(doc);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listMyDocuments() {
        User user = securityService.getCurrentUser();
        List<Candidate> myCandidates = candidateRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail());
        if (myCandidates.isEmpty()) return List.of();
        List<UUID> ids = myCandidates.stream().map(Candidate::getId).toList();
        return documentRepository.findByCandidateIdInOrderByCreatedAtDesc(ids).stream()
                .filter(d -> d.getStatus() != DocumentStatus.DRAFT)
                .map(this::documentToMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> candidateSign(
            UUID documentId,
            String signerName,
            String signatureData,
            String ipAddress,
            String userAgent
    ) {
        User user = securityService.getCurrentUser();
        CandidateDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }
        if (doc.getStatus() != DocumentStatus.SENT_TO_CANDIDATE) {
            throw new IllegalStateException("Document is not awaiting your signature (status: " + doc.getStatus() + ")");
        }

        String hash = doc.getContentSha256() != null ? doc.getContentSha256() : sha256(doc.getTitle() + "\n" + doc.getBodyText());
        doc.setContentSha256(hash);
        doc.setStatus(DocumentStatus.COMPLETED);
        documentRepository.save(doc);

        DocumentSignature sig = signatureRepository
                .findByDocumentIdAndSignerRole(doc.getId(), SignerRole.CANDIDATE)
                .orElseGet(DocumentSignature::new);
        sig.setDocument(doc);
        sig.setSignerRole(SignerRole.CANDIDATE);
        sig.setSignerUserId(user.getId());
        sig.setSignerName(signerName != null && !signerName.isBlank() ? signerName.trim() : doc.getCandidate().getFullName());
        sig.setSignerEmail(user.getEmail());
        sig.setSignerTitle("Candidate");
        sig.setSignatureData(signatureData);
        sig.setDocumentSha256(hash);
        sig.setIpAddress(ipAddress);
        sig.setUserAgent(userAgent);
        sig.setSignedAt(LocalDateTime.now());
        signatureRepository.save(sig);

        // Automatically initiate BGV case when candidate signs Offer / Joining / Internship letter
        if (doc.getDocType() == DocumentType.OFFER_LETTER
                || doc.getDocType() == DocumentType.JOINING_LETTER
                || doc.getDocType() == DocumentType.INTERNSHIP_LETTER) {
            bgvService.ensureBgvCaseExists(doc.getCompany(), doc.getHiringDrive(), doc.getCandidate());
        }

        activityLogService.record(doc.getCompany(), user, "DOCUMENTS", "DOCUMENT_CANDIDATE_SIGNED", "DOCUMENT", doc.getId().toString(),
                doc.getCandidate().getFullName() + " countersigned '" + doc.getTitle() + "'", ipAddress);
        return documentToMap(doc);
    }

    @Transactional
    public Map<String, Object> candidateDecline(UUID documentId, String reason) {
        User user = securityService.getCurrentUser();
        CandidateDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }
        if (doc.getStatus() != DocumentStatus.SENT_TO_CANDIDATE) {
            throw new IllegalStateException("Only pending documents can be declined.");
        }
        doc.setStatus(DocumentStatus.DECLINED);
        doc.setDeclineReason(reason);
        return documentToMap(documentRepository.save(doc));
    }

    @Transactional(readOnly = true)
    public byte[] renderPdfForAdmin(UUID hiringDriveId, UUID documentId) {
        Company company = securityService.getCurrentUserCompany();
        CandidateDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.getCompany().getId().equals(company.getId())
                || !doc.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new AccessDeniedException("Access denied");
        }
        List<DocumentSignature> sigs = signatureRepository.findByDocumentIdOrderBySignedAtAsc(doc.getId());
        return documentPdfService.renderPdf(doc, sigs);
    }

    @Transactional(readOnly = true)
    public byte[] renderPdfForCandidate(UUID documentId) {
        User user = securityService.getCurrentUser();
        CandidateDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.getCandidate().getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new AccessDeniedException("Access denied");
        }
        List<DocumentSignature> sigs = signatureRepository.findByDocumentIdOrderBySignedAtAsc(doc.getId());
        return documentPdfService.renderPdf(doc, sigs);
    }

    private HiringDrive resolveDrive(UUID hiringDriveId, UUID companyId) {
        HiringDrive drive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        if (!drive.getCompany().getId().equals(companyId)) {
            throw new AccessDeniedException("Access denied");
        }
        return drive;
    }

    private Candidate resolveCandidate(UUID candidateId, UUID hiringDriveId) {
        Candidate c = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (!c.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Candidate not found in drive");
        }
        return c;
    }

    private User resolveDesignatedSigner(UUID designatedSignerId, UUID companyId) {
        if (designatedSignerId == null) return null;
        User signer = userRepository.findByIdAndCompany_Id(designatedSignerId, companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Designated signatory not found in your company"));
        if (!permissionService.hasPermission(signer, Permission.DOCUMENTS_SIGN)) {
            throw new IllegalArgumentException(signer.getFullName() + " does not have DOCUMENTS_SIGN permission.");
        }
        return signer;
    }

    private Map<String, Object> templateToMap(DocumentTemplate t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("docType", t.getDocType().name());
        m.put("name", t.getName());
        m.put("description", t.getDescription());
        m.put("bodyText", t.getBodyText());
        m.put("logoData", t.getLogoData());
        m.put("layoutJson", t.getLayoutJson());
        m.put("system", t.isSystem());
        return m;
    }

    private Map<String, Object> documentToMap(CandidateDocument doc) {
        List<DocumentSignature> sigs = signatureRepository.findByDocumentIdOrderBySignedAtAsc(doc.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", doc.getId());
        m.put("hiringDriveId", doc.getHiringDrive().getId());
        m.put("hiringDriveTitle", doc.getHiringDrive().getTitle());
        m.put("companyName", doc.getCompany().getName());
        m.put("candidateId", doc.getCandidate().getId());
        m.put("candidateName", doc.getCandidate().getFullName());
        m.put("candidateEmail", doc.getCandidate().getEmail());
        m.put("docType", doc.getDocType().name());
        m.put("title", doc.getTitle());
        m.put("bodyText", doc.getBodyText());
        m.put("logoData", doc.getLogoData());
        m.put("layoutJson", doc.getLayoutJson());
        m.put("status", doc.getStatus().name());
        m.put("contentSha256", doc.getContentSha256());
        m.put("declineReason", doc.getDeclineReason());
        m.put("expiresAt", doc.getExpiresAt());
        m.put("createdAt", doc.getCreatedAt());
        m.put("designatedSignerId", doc.getDesignatedSigner() != null ? doc.getDesignatedSigner().getId() : null);
        m.put("designatedSignerName", doc.getDesignatedSigner() != null ? doc.getDesignatedSigner().getFullName() : null);
        m.put("designatedSignerEmail", doc.getDesignatedSigner() != null ? doc.getDesignatedSigner().getEmail() : null);
        m.put("signatures", sigs.stream().map(s -> {
            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("id", s.getId());
            sm.put("signerRole", s.getSignerRole().name());
            sm.put("signerName", s.getSignerName());
            sm.put("signerTitle", s.getSignerTitle());
            sm.put("signedAt", s.getSignedAt());
            return sm;
        }).toList());
        return m;
    }

    private String writeJsonSafe(Object obj) {
        if (obj == null) return null;
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return null;
        }
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return null;
        }
    }
}
