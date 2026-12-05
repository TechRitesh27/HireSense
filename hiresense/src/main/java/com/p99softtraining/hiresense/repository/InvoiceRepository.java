package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    List<Invoice> findByCompanyIdOrderByIssuedAtDesc(UUID companyId);

    List<Invoice> findAllByOrderByIssuedAtDesc();
}
