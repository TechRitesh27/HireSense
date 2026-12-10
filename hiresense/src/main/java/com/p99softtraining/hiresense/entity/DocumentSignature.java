package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.SignerRole;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(
        name = "document_signatures",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_doc_signer_role", columnNames = {"document_id", "signer_role"})
        }
)
public class DocumentSignature extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "document_id", nullable = false)
    private CandidateDocument document;

    @Enumerated(EnumType.STRING)
    @Column(name = "signer_role", nullable = false, length = 20)
    private SignerRole signerRole;

    @Column(name = "signer_user_id")
    private UUID signerUserId;

    @Column(name = "signer_name", nullable = false, length = 200)
    private String signerName;

    @Column(name = "signer_email", length = 200)
    private String signerEmail;

    @Column(name = "signer_title", length = 150)
    private String signerTitle;

    @Column(name = "signature_data", nullable = false, columnDefinition = "TEXT")
    private String signatureData;

    @Column(name = "document_sha256", length = 64)
    private String documentSha256;

    @Column(name = "ip_address", length = 100)
    private String ipAddress;

    @Column(name = "user_agent", length = 400)
    private String userAgent;

    @Column(name = "signed_at", nullable = false)
    private LocalDateTime signedAt = LocalDateTime.now();
}
