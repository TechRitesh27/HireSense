package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.AssessmentSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssessmentSubmissionRepository extends JpaRepository<AssessmentSubmission, UUID> {

    Optional<AssessmentSubmission> findByRoundAssessmentIdAndCandidateId(
            UUID roundAssessmentId, UUID candidateId);

    boolean existsByRoundAssessmentIdAndCandidateId(UUID roundAssessmentId, UUID candidateId);

    List<AssessmentSubmission> findByRoundAssessmentId(UUID roundAssessmentId);
}
