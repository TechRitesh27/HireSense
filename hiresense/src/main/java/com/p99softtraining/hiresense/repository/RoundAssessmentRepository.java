package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.RoundAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface RoundAssessmentRepository extends JpaRepository<RoundAssessment, UUID> {

    Optional<RoundAssessment> findByInterviewRoundId(UUID interviewRoundId);
}
