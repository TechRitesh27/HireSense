package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.CandidateDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CandidateDocumentRepository extends JpaRepository<CandidateDocument, UUID> {

    List<CandidateDocument> findByHiringDriveIdAndCandidateIdOrderByCreatedAtDesc(UUID hiringDriveId, UUID candidateId);

    List<CandidateDocument> findByCandidateIdInOrderByCreatedAtDesc(List<UUID> candidateIds);
}
