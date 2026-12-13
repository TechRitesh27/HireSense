package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.CandidateAccountProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CandidateAccountProfileRepository extends JpaRepository<CandidateAccountProfile, UUID> {

    Optional<CandidateAccountProfile> findByUserId(UUID userId);

    List<CandidateAccountProfile> findByShareTrackRecordTrue();
}
