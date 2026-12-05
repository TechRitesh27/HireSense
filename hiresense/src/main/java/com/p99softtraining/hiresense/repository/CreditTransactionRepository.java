package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.CreditTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CreditTransactionRepository extends JpaRepository<CreditTransaction, UUID> {

    List<CreditTransaction> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);

    List<CreditTransaction> findAllByOrderByCreatedAtDesc();
}
