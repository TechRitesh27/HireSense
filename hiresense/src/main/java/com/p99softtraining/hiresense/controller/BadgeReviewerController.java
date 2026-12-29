package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.*;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.SecurityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/badges/reviewers")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Transactional
public class BadgeReviewerController {
    private final UserRepository users;
    private final SecurityService security;
    private final EmailQueueService emails;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    public record Invitation(@NotBlank @Size(max=100) String name, @NotBlank @Email @Size(max=255) String email) {}
    public record Staff(UUID id, String name, String email, AccountStatus status) {}

    private void requireAdmin() {
        User admin = security.getCurrentUser();
        if (admin.getRole()!=Role.SUPER_ADMIN || admin.getCompany()!=null || admin.getAccountStatus()!=AccountStatus.ACTIVE)
            throw new AccessDeniedException("Only platform administrators can manage reviewers.");
    }

    @GetMapping
    public List<Staff> list() {
        requireAdmin();
        return users.findByCompanyIdAndRole(null,Role.BADGE_REVIEWER).stream()
                .filter(u->u.getAccountStatus()!=AccountStatus.DISABLED)
                .map(u->new Staff(u.getId(),u.getFullName(),u.getEmail(),u.getAccountStatus())).toList();
    }

    @PostMapping
    public void invite(@Valid @RequestBody Invitation input) {
        requireAdmin();
        String email = input.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email))
            throw new IllegalArgumentException("Choose a dedicated reviewer email that is not already registered.");
        User user = new User();
        user.setEmail(email);
        user.setFullName(input.name().strip());
        user.setRole(Role.BADGE_REVIEWER);
        user.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
        user.setInviteToken(UUID.randomUUID().toString());
        user.setOtpCode(String.format("%06d",RANDOM.nextInt(1_000_000)));
        user.setOtpSentAt(LocalDateTime.now());
        user.setOtpExpiresAt(user.getOtpSentAt().plusHours(24));
        emails.enqueueAccountInviteEmail(users.save(user),frontendUrl);
    }

    @DeleteMapping("/{id}")
    public void disable(@PathVariable UUID id) {
        requireAdmin();
        User user = users.findByIdAndRole(id,Role.BADGE_REVIEWER)
                .orElseThrow(()->new IllegalArgumentException("Choose a reviewer from the list."));
        user.setAccountStatus(AccountStatus.DISABLED);
        user.setEmailVerified(false);
        user.setInviteToken(null);
        user.setOtpCode(null);
        user.setOtpExpiresAt(null);
    }
}
