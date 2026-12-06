package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.Candidate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CandidateRepository extends JpaRepository<Candidate, UUID> {

    boolean existsByHiringDriveIdAndEmail(UUID hiringDriveId, String email);

    boolean existsByHiringDriveIdAndEmailIgnoreCase(UUID hiringDriveId, String email);

    List<Candidate> findByHiringDriveIdOrderByCreatedAtDesc(UUID hiringDriveId);

    List<Candidate> findByEmailIgnoreCaseOrderByCreatedAtDesc(String email);

    @Query("SELECT c.id FROM Candidate c WHERE c.resumeUrl IS NOT NULL AND TRIM(c.resumeUrl) <> '' " +
           "AND (NOT EXISTS (SELECT p.id FROM CandidateProfile p WHERE p.candidate.id = c.id) " +
           "OR EXISTS (SELECT p.id FROM CandidateProfile p WHERE p.candidate.id = c.id AND p.status = com.p99softtraining.hiresense.enums.ProfileStatus.FAILED AND p.parsedAt IS NULL))")
    List<UUID> findCandidateIdsPendingAutoParse();
}
