package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.ActivityLog;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.repository.ActivityLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final SecurityService securityService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(
            Company company,
            User actor,
            String category,
            String action,
            String targetType,
            String targetId,
            String details,
            String ipAddress
    ) {
        try {
            ActivityLog log = new ActivityLog();
            log.setCompany(company != null ? company : (actor != null ? actor.getCompany() : null));
            if (actor != null) {
                log.setActorId(actor.getId());
                log.setActorName(actor.getFullName());
                log.setActorEmail(actor.getEmail());
            }
            log.setCategory(category);
            log.setAction(action);
            log.setTargetType(targetType);
            log.setTargetId(targetId);
            log.setDetails(details);
            log.setIpAddress(ipAddress);
            activityLogRepository.save(log);
        } catch (Exception ignored) {
            // Audit logging should never break primary user flows
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listCompanyLogs(String category) {
        Company company = securityService.getCurrentUserCompany();
        List<ActivityLog> rows = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category))
                ? activityLogRepository.findTop200ByCompanyIdAndCategoryOrderByCreatedAtDesc(company.getId(), category)
                : activityLogRepository.findTop200ByCompanyIdOrderByCreatedAtDesc(company.getId());

        return rows.stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("actorName", r.getActorName());
            m.put("actorEmail", r.getActorEmail());
            m.put("category", r.getCategory());
            m.put("action", r.getAction());
            m.put("targetType", r.getTargetType());
            m.put("targetId", r.getTargetId());
            m.put("details", r.getDetails());
            m.put("ipAddress", r.getIpAddress());
            m.put("createdAt", r.getCreatedAt());
            return m;
        }).toList();
    }
}
