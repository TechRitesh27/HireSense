package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.DocumentTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DocumentTemplateRepository extends JpaRepository<DocumentTemplate, UUID> {

    @Query("SELECT t FROM DocumentTemplate t WHERE t.system = true OR t.company.id = :companyId ORDER BY t.system DESC, t.name ASC")
    List<DocumentTemplate> findAvailableForCompany(@Param("companyId") UUID companyId);
}
