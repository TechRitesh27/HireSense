package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.CompanyRole;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.AccountStatus;
import com.p99softtraining.hiresense.enums.Permission;
import com.p99softtraining.hiresense.enums.Role;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CompanyRoleRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RbacService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private final CompanyRoleRepository companyRoleRepository;
    private final UserRepository userRepository;
    private final SecurityService securityService;
    private final PermissionService permissionService;
    private final EmailQueueService emailQueueService;
    private final ActivityLogService activityLogService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    public List<Map<String, String>> getPermissionCatalog() {
        return permissionService.getPermissionCatalog();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listRoles() {
        Company company = securityService.getCurrentUserCompany();
        return companyRoleRepository.findByCompanyIdOrderByNameAsc(company.getId())
                .stream()
                .map(this::roleToMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> createRole(String name, String description, List<String> permissions) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.TEAM_MANAGE);
        Company company = securityService.getCurrentUserCompany();

        String trimmed = name != null ? name.trim() : "";
        if (trimmed.isBlank()) {
            throw new IllegalArgumentException("Role name is required.");
        }
        if (companyRoleRepository.existsByCompanyIdAndNameIgnoreCase(company.getId(), trimmed)) {
            throw new ResourceAlreadyExistsException("A role with this name already exists.");
        }

        CompanyRole role = new CompanyRole();
        role.setCompany(company);
        role.setName(trimmed);
        role.setDescription(description);
        role.setPermissionsJson(serializePermissions(permissions));
        CompanyRole saved = companyRoleRepository.save(role);
        activityLogService.record(company, current, "RBAC", "ROLE_CREATED", "ROLE", saved.getId().toString(), "Created role '" + saved.getName() + "'", null);
        return roleToMap(saved);
    }

    @Transactional
    public Map<String, Object> updateRole(UUID roleId, String name, String description, List<String> permissions) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.TEAM_MANAGE);
        Company company = securityService.getCurrentUserCompany();

        CompanyRole role = companyRoleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));
        if (!role.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        if (name != null && !name.isBlank()) {
            role.setName(name.trim());
        }
        role.setDescription(description);
        if (permissions != null) {
            role.setPermissionsJson(serializePermissions(permissions));
        }
        CompanyRole saved = companyRoleRepository.save(role);
        activityLogService.record(company, current, "RBAC", "ROLE_UPDATED", "ROLE", saved.getId().toString(), "Updated role '" + saved.getName() + "'", null);
        return roleToMap(saved);
    }

    @Transactional
    public void deleteRole(UUID roleId) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.TEAM_MANAGE);
        Company company = securityService.getCurrentUserCompany();

        CompanyRole role = companyRoleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));
        if (!role.getCompany().getId().equals(company.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        // Detach any users referencing this role before deleting
        for (User u : userRepository.findByCompanyIdOrderByFullNameAsc(company.getId())) {
            if (u.getCompanyRole() != null && u.getCompanyRole().getId().equals(roleId)) {
                u.setCompanyRole(null);
                userRepository.save(u);
            }
        }
        companyRoleRepository.delete(role);
        activityLogService.record(company, current, "RBAC", "ROLE_DELETED", "ROLE", roleId.toString(), "Deleted role '" + role.getName() + "'", null);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listCompanyMembers() {
        Company company = securityService.getCurrentUserCompany();
        return userRepository.findByCompanyIdOrderByFullNameAsc(company.getId()).stream()
                .map(this::memberToMap)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAuthorizedSignatories() {
        Company company = securityService.getCurrentUserCompany();
        return userRepository.findByCompanyIdOrderByFullNameAsc(company.getId()).stream()
                .filter(u -> permissionService.hasPermission(u, Permission.DOCUMENTS_SIGN))
                .map(this::memberToMap)
                .toList();
    }

    @Transactional
    public Map<String, Object> inviteMember(String fullName, String email, UUID companyRoleId, String jobTitle, String baseRoleStr) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.TEAM_MANAGE);
        Company company = securityService.getCurrentUserCompany();

        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        if (cleanEmail.isBlank() || fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Full name and email are required.");
        }
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new ResourceAlreadyExistsException("A user with this email already exists.");
        }

        CompanyRole assignedRole = null;
        if (companyRoleId != null) {
            assignedRole = companyRoleRepository.findById(companyRoleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Custom role not found"));
            if (!assignedRole.getCompany().getId().equals(company.getId())) {
                throw new AccessDeniedException("Access denied");
            }
        }

        // Route portal access: explicit INTERVIEWER or single-permission INTERVIEW_CONDUCT -> Role.INTERVIEWER; otherwise Role.COMPANY_ADMIN
        Role baseRole = Role.COMPANY_ADMIN;
        if (assignedRole != null) {
            List<String> perms = parsePermissions(assignedRole.getPermissionsJson());
            if (perms.size() == 1 && Permission.INTERVIEW_CONDUCT.name().equals(perms.get(0))) {
                baseRole = Role.INTERVIEWER;
            }
        } else if ("INTERVIEWER".equalsIgnoreCase(baseRoleStr)) {
            baseRole = Role.INTERVIEWER;
        }

        User member = new User();
        member.setFullName(fullName.trim());
        member.setEmail(cleanEmail);
        member.setRole(baseRole);
        member.setCompany(company);
        member.setCompanyRole(assignedRole);
        String resolvedJobTitle = jobTitle != null && !jobTitle.isBlank()
                ? jobTitle.trim()
                : (assignedRole != null ? assignedRole.getName() : (baseRole == Role.INTERVIEWER ? "Interviewer" : null));
        member.setJobTitle(resolvedJobTitle);
        member.setPassword(null);
        member.setEmailVerified(false);
        member.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
        member.setInviteToken(UUID.randomUUID().toString());
        member.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        member.setOtpExpiresAt(LocalDateTime.now().plusHours(24));

        User saved = userRepository.save(member);
        emailQueueService.enqueueAccountInviteEmail(saved, frontendUrl);
        activityLogService.record(company, current, "RBAC", "MEMBER_INVITED", "USER", saved.getId().toString(),
                "Invited " + saved.getEmail() + (assignedRole != null ? " as " + assignedRole.getName() : ""), null);
        return memberToMap(saved);
    }

    @Transactional
    public Map<String, Object> assignMemberRole(UUID userId, UUID companyRoleId, String jobTitle, String baseRoleStr) {
        User current = securityService.getCurrentUser();
        permissionService.requirePermission(current, Permission.TEAM_MANAGE);
        Company company = securityService.getCurrentUserCompany();

        User target = userRepository.findByIdAndCompany_Id(userId, company.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));

        CompanyRole assignedRole = null;
        if (companyRoleId != null) {
            assignedRole = companyRoleRepository.findById(companyRoleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Custom role not found"));
            if (!assignedRole.getCompany().getId().equals(company.getId())) {
                throw new AccessDeniedException("Access denied");
            }
        }

        Role newBaseRole = Role.COMPANY_ADMIN;
        if (assignedRole != null) {
            List<String> perms = parsePermissions(assignedRole.getPermissionsJson());
            if (perms.size() == 1 && Permission.INTERVIEW_CONDUCT.name().equals(perms.get(0))) {
                newBaseRole = Role.INTERVIEWER;
            }
        } else if ("INTERVIEWER".equalsIgnoreCase(baseRoleStr)) {
            newBaseRole = Role.INTERVIEWER;
        }

        target.setRole(newBaseRole);
        target.setCompanyRole(assignedRole);
        if (jobTitle != null) {
            target.setJobTitle(jobTitle.trim());
        }
        User saved = userRepository.save(target);
        String roleLabel = assignedRole != null
                ? assignedRole.getName()
                : (newBaseRole == Role.INTERVIEWER ? "Interviewer" : "Full Company Admin");
        activityLogService.record(company, current, "RBAC", "MEMBER_ROLE_ASSIGNED", "USER", saved.getId().toString(),
                "Assigned role '" + roleLabel + "' to " + saved.getEmail(), null);
        return memberToMap(saved);
    }

    private String serializePermissions(List<String> permissions) {
        Set<String> valid = new java.util.LinkedHashSet<>();
        if (permissions != null) {
            for (String p : permissions) {
                try {
                    valid.add(Permission.valueOf(p).name());
                } catch (Exception ignored) {
                    // ignore unknown permission keys
                }
            }
        }
        try {
            return objectMapper.writeValueAsString(valid);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> parsePermissions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private Map<String, Object> roleToMap(CompanyRole r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("name", r.getName());
        m.put("description", r.getDescription());
        m.put("permissions", parsePermissions(r.getPermissionsJson()));
        m.put("createdAt", r.getCreatedAt());
        return m;
    }

    private Map<String, Object> memberToMap(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("fullName", u.getFullName());
        m.put("email", u.getEmail());
        m.put("baseRole", u.getRole().name());
        m.put("customRoleId", u.getCompanyRole() != null ? u.getCompanyRole().getId() : null);
        m.put("customRoleName", u.getCompanyRole() != null ? u.getCompanyRole().getName() : null);
        m.put("jobTitle", u.getJobTitle());
        m.put("accountStatus", u.getAccountStatus().name());
        m.put("permissions", permissionService.resolvePermissions(u));
        return m;
    }
}
