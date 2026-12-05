package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.EmailVerification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmailVerificationRepository extends JpaRepository<EmailVerification, UUID> {

    Optional<EmailVerification> findTopByEmailIgnoreCaseOrderByCreatedAtDesc(String email);

    Optional<EmailVerification> findByVerificationTokenAndEmailIgnoreCase(String verificationToken, String email);
}
