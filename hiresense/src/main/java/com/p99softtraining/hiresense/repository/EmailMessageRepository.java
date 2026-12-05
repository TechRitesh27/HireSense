package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.EmailMessage;
import com.p99softtraining.hiresense.enums.EmailStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface EmailMessageRepository extends JpaRepository<EmailMessage, UUID> {

    List<EmailMessage> findTop20ByStatusAndNextRetryAtLessThanEqualOrderByCreatedAtAsc(
            EmailStatus status, LocalDateTime now);

    List<EmailMessage> findTop50ByCompanyIdOrderByCreatedAtDesc(UUID companyId);
}
