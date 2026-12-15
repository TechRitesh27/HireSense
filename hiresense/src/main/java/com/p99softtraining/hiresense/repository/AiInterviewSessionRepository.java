package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.AiInterviewSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiInterviewSessionRepository extends JpaRepository<AiInterviewSession, UUID> {

    Optional<AiInterviewSession> findByCandidateIdAndInterviewRoundId(UUID candidateId, UUID interviewRoundId);

    List<AiInterviewSession> findByCandidateIdAndHiringDriveIdOrderByCreatedAtDesc(UUID candidateId, UUID hiringDriveId);

    List<AiInterviewSession> findByCandidateIdIn(List<UUID> candidateIds);
}
