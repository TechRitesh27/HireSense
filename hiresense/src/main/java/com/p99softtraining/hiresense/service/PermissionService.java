package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.Permission;
import com.p99softtraining.hiresense.enums.Role;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class PermissionService {

    private final ObjectMapper objectMapper = new ObjectMapper();

    public Set<String> resolvePermissions(User user) {
        if (user == null) return Set.of();

        if (user.getCompanyRole() != null && user.getCompanyRole().getPermissionsJson() != null) {
            try {
                List<String> list = objectMapper.readValue(
                        user.getCompanyRole().getPermissionsJson(),
                        new TypeReference<List<String>>() {}
                );
                return new LinkedHashSet<>(list);
            } catch (Exception ignored) {
                // fall through to role defaults
            }
        }

        if (user.getRole() == Role.COMPANY_ADMIN) {
            Set<String> all = new LinkedHashSet<>();
            for (Permission p : Permission.values()) {
                all.add(p.name());
            }
            return all;
        }
        if (user.getRole() == Role.INTERVIEWER) {
            return Set.of(Permission.INTERVIEW_CONDUCT.name());
        }
        return Set.of();
    }

    public boolean hasPermission(User user, Permission permission) {
        if (user == null || permission == null) return false;
        return resolvePermissions(user).contains(permission.name());
    }

    public void requirePermission(User user, Permission permission) {
        if (!hasPermission(user, permission)) {
            throw new AccessDeniedException(
                    "Access denied: your role does not have the '" + permission.name() + "' permission.");
        }
    }

    public List<Map<String, String>> getPermissionCatalog() {
        List<Map<String, String>> out = new ArrayList<>();
        Arrays.stream(Permission.values()).forEach(p -> {
            Map<String, String> m = new LinkedHashMap<>();
            m.put("key", p.name());
            m.put("category", p.category());
            m.put("description", p.description());
            out.add(m);
        });
        return out;
    }
}
