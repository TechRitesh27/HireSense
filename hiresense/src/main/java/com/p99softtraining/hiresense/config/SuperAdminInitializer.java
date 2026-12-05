package com.p99softtraining.hiresense.config;

import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.AccountStatus;
import com.p99softtraining.hiresense.enums.Role;
import com.p99softtraining.hiresense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class SuperAdminInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${superadmin.email:}")
    private String superAdminEmail;

    @Value("${superadmin.password:}")
    private String superAdminPassword;

    @Value("${superadmin.name:Super Admin}")
    private String superAdminName;

    @Override
    public void run(String... args) {
        if (superAdminEmail == null || superAdminEmail.isBlank() ||
            superAdminPassword == null || superAdminPassword.isBlank()) {
            log.info("No superadmin credentials configured in environment. Skipping auto-initialization.");
            return;
        }

        final String email = superAdminEmail.trim();
        userRepository.findByEmail(email).ifPresentOrElse(
                user -> {
                    // Update password and ensure role is SUPER_ADMIN
                    user.setPassword(passwordEncoder.encode(superAdminPassword));
                    user.setRole(Role.SUPER_ADMIN);
                    user.setEmailVerified(true);
                    user.setAccountStatus(AccountStatus.ACTIVE);
                    if (user.getFullName() == null || user.getFullName().isBlank()) {
                        user.setFullName(superAdminName);
                    }
                    userRepository.save(user);
                    log.info("SuperAdmin password successfully synced from environment for email: {}", email);
                },
                () -> {
                    User newSuperAdmin = new User();
                    newSuperAdmin.setFullName(superAdminName);
                    newSuperAdmin.setEmail(email);
                    newSuperAdmin.setPassword(passwordEncoder.encode(superAdminPassword));
                    newSuperAdmin.setRole(Role.SUPER_ADMIN);
                    newSuperAdmin.setEmailVerified(true);
                    newSuperAdmin.setAccountStatus(AccountStatus.ACTIVE);
                    userRepository.save(newSuperAdmin);
                    log.info("SuperAdmin successfully created from environment with email: {}", email);
                }
        );
    }
}

