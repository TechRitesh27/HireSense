package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.DocumentSignature;
import com.p99softtraining.hiresense.enums.SignerRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DocumentSignatureRepository extends JpaRepository<DocumentSignature, UUID> {

    List<DocumentSignature> findByDocumentIdOrderBySignedAtAsc(UUID documentId);

    Optional<DocumentSignature> findByDocumentIdAndSignerRole(UUID documentId, SignerRole signerRole);
}
