package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.BgvCase;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BgvCaseRepository extends JpaRepository<BgvCase, UUID> {

    Optional<BgvCase> findByHiringDriveIdAndCandidateId(UUID hiringDriveId, UUID candidateId);

    List<BgvCase> findByCandidateIdInOrderByCreatedAtDesc(List<UUID> candidateIds);
}
