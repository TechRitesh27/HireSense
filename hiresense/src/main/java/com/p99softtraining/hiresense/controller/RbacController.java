package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.service.RbacService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rbac")
@PreAuthorize("hasRole('COMPANY_ADMIN')")
@RequiredArgsConstructor
public class RbacController {

    private final RbacService rbacService;

    @GetMapping("/permissions")
    public ResponseEntity<List<Map<String, String>>> getPermissionCatalog() {
        return ResponseEntity.ok(rbacService.getPermissionCatalog());
    }

    @GetMapping("/roles")
    public ResponseEntity<List<Map<String, Object>>> listRoles() {
        return ResponseEntity.ok(rbacService.listRoles());
    }

    @PostMapping("/roles")
    public ResponseEntity<Map<String, Object>> createRole(@RequestBody RoleRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(rbacService.createRole(req.getName(), req.getDescription(), req.getPermissions()));
    }

    @PutMapping("/roles/{roleId}")
    public ResponseEntity<Map<String, Object>> updateRole(
            @PathVariable UUID roleId,
            @RequestBody RoleRequest req
    ) {
        return ResponseEntity.ok(rbacService.updateRole(roleId, req.getName(), req.getDescription(), req.getPermissions()));
    }

    @DeleteMapping("/roles/{roleId}")
    public ResponseEntity<Void> deleteRole(@PathVariable UUID roleId) {
        rbacService.deleteRole(roleId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/members")
    public ResponseEntity<List<Map<String, Object>>> listMembers() {
        return ResponseEntity.ok(rbacService.listCompanyMembers());
    }

    @GetMapping("/signatories")
    public ResponseEntity<List<Map<String, Object>>> listSignatories() {
        return ResponseEntity.ok(rbacService.listAuthorizedSignatories());
    }

    @PostMapping("/members/invite")
    public ResponseEntity<Map<String, Object>> inviteMember(@RequestBody InviteMemberRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(rbacService.inviteMember(req.getFullName(), req.getEmail(), req.getCompanyRoleId(), req.getJobTitle(), req.getBaseRole()));
    }

    @PutMapping("/members/{userId}/role")
    public ResponseEntity<Map<String, Object>> assignMemberRole(
            @PathVariable UUID userId,
            @RequestBody AssignRoleRequest req
    ) {
        return ResponseEntity.ok(rbacService.assignMemberRole(userId, req.getCompanyRoleId(), req.getJobTitle(), req.getBaseRole()));
    }

    @Data
    public static class RoleRequest {
        private String name;
        private String description;
        private List<String> permissions;
    }

    @Data
    public static class InviteMemberRequest {
        private String fullName;
        private String email;
        private UUID companyRoleId;
        private String jobTitle;
        private String baseRole;
    }

    @Data
    public static class AssignRoleRequest {
        private UUID companyRoleId;
        private String jobTitle;
        private String baseRole;
    }
}
