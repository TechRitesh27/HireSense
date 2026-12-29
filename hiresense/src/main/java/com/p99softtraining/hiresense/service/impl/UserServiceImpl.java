package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.dto.request.ActivateAccountRequest;
import com.p99softtraining.hiresense.dto.request.CreateUserRequest;
import com.p99softtraining.hiresense.dto.request.ForgotPasswordRequest;
import com.p99softtraining.hiresense.dto.request.LoginRequest;
import com.p99softtraining.hiresense.dto.request.RegisterRequest;
import com.p99softtraining.hiresense.dto.request.ResendOtpRequest;
import com.p99softtraining.hiresense.dto.request.ResetPasswordRequest;
import com.p99softtraining.hiresense.dto.request.SelfRegisterCompanyRequest;
import com.p99softtraining.hiresense.dto.request.SelfRegisterUserRequest;
import com.p99softtraining.hiresense.dto.request.UpdateProfileRequest;
import com.p99softtraining.hiresense.dto.response.AuthResponse;
import com.p99softtraining.hiresense.dto.response.UserResponse;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.AccountStatus;
import com.p99softtraining.hiresense.enums.Role;
import com.p99softtraining.hiresense.exception.OtpCooldownException;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CompanyRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.security.JwtService;
import com.p99softtraining.hiresense.service.ActivityLogService;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.PermissionService;
import com.p99softtraining.hiresense.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailQueueService emailQueueService;
    private final PermissionService permissionService;
    private final ActivityLogService activityLogService;

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long OTP_RESEND_COOLDOWN_SECONDS = 60L;

    @Override
    public AuthResponse register(RegisterRequest request) {

        if (request.getRole() != Role.SUPER_ADMIN) {
            throw new IllegalArgumentException("Only super admin can be registered from this endpoint");
        }

        if (userRepository.existsByRole(Role.SUPER_ADMIN)) {
            throw new ResourceAlreadyExistsException("Super admin already exists");
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }

        User user = new User();

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));

        user.setRole(Role.SUPER_ADMIN);
        user.setEmailVerified(true);
        user.setAccountStatus(AccountStatus.ACTIVE);

        User savedUser = userRepository.save(user);

        String token = jwtService.generateToken(savedUser.getEmail(), savedUser.getRole().name());

        return buildAuthResponse(token, savedUser);
    }

    @Override
    public AuthResponse login(LoginRequest loginRequest) {

        User user = userRepository.findByEmail(loginRequest.getEmail())
                .orElseThrow(() ->
                            new BadCredentialsException("Invalid credentials")
                        );

        if (user.getAccountStatus() == AccountStatus.DISABLED) {
            throw new IllegalStateException("This account is disabled. Contact your administrator.");
        }
        if (!user.isEmailVerified() || user.getAccountStatus() == AccountStatus.PENDING_ACTIVATION || user.getPassword() == null) {
            throw new IllegalStateException(
                    "Account not activated or email not verified. Please check your email for the 6-digit verification OTP.");
        }

        if (user.getAccountStatus() == AccountStatus.DISABLED) {
            throw new IllegalStateException("This account has been disabled.");
        }

        boolean passwordMatches = passwordEncoder.matches(
                loginRequest.getPassword(),
                user.getPassword()
        );

        if (!passwordMatches) {
            throw new BadCredentialsException("Invalid credentials");
        }

        String token = jwtService.generateToken(user.getEmail(), user.getRole().name());

        if (user.getCompany() != null) {
            activityLogService.record(
                    user.getCompany(), user, "AUTH", "LOGIN_SUCCESS",
                    "USER", user.getId().toString(),
                    "Signed in as " + user.getRole().name() + (user.getCompanyRole() != null ? " (" + user.getCompanyRole().getName() + ")" : ""),
                    null
            );
        }

        return buildAuthResponse(token, user);
    }

    @Override
    @Transactional
    public AuthResponse activateAccount(ActivateAccountRequest request) {
        User user = userRepository.findByEmail(request.getEmail().trim())
                .orElseThrow(() -> new ResourceNotFoundException("No account found for this email"));

        if (user.getAccountStatus() == AccountStatus.DISABLED) {
            throw new IllegalStateException("This account has been disabled.");
        }

        boolean tokenMatches = request.getInviteToken() != null
                && !request.getInviteToken().isBlank()
                && request.getInviteToken().equals(user.getInviteToken());

        boolean otpMatches = request.getOtpCode() != null
                && !request.getOtpCode().isBlank()
                && request.getOtpCode().trim().equals(user.getOtpCode());

        if (!tokenMatches && !otpMatches) {
            throw new IllegalArgumentException("Invalid invite token or OTP code.");
        }

        if (user.getOtpExpiresAt() == null || user.getOtpExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalStateException("Verification code has expired. Please request a new OTP.");
        }

        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getNewPassword().length() < 6) {
                throw new IllegalArgumentException("Password must be at least 6 characters.");
            }
            user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        } else if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new IllegalArgumentException("New password (at least 6 characters) is required.");
        }
        user.setEmailVerified(true);
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setInviteToken(null);
        user.setOtpCode(null);
        user.setOtpExpiresAt(null);

        User saved = userRepository.save(user);
        String jwt = jwtService.generateToken(saved.getEmail(), saved.getRole().name());
        return buildAuthResponse(jwt, saved);
    }

    @Override
    @Transactional
    public void resendOtp(ResendOtpRequest request) {
        User user = userRepository.findByEmail(request.getEmail().trim())
                .orElseThrow(() -> new ResourceNotFoundException("No account found for this email"));

        LocalDateTime now = LocalDateTime.now();
        if (user.getOtpSentAt() != null) {
            LocalDateTime allowedAt = user.getOtpSentAt().plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
            if (allowedAt.isAfter(now)) {
                long remaining = Math.max(1L, java.time.temporal.ChronoUnit.SECONDS.between(now, allowedAt));
                throw new OtpCooldownException(
                        "Please wait " + remaining + "s before requesting a new OTP.", remaining);
            }
        }

        user.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        user.setOtpExpiresAt(now.plusMinutes(15));
        user.setOtpSentAt(now);
        if (user.getInviteToken() == null) {
            user.setInviteToken(UUID.randomUUID().toString());
        }
        User saved = userRepository.save(user);
        emailQueueService.enqueueOtpEmail(saved);
    }

    @Override
    @Transactional
    public void requestPasswordReset(ForgotPasswordRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("No account found for this email"));

        if (user.getAccountStatus() == AccountStatus.DISABLED) {
            throw new IllegalStateException("This account is disabled. Contact your administrator.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getOtpSentAt() != null) {
            LocalDateTime allowedAt = user.getOtpSentAt().plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
            if (allowedAt.isAfter(now)) {
                long remaining = Math.max(1L, java.time.temporal.ChronoUnit.SECONDS.between(now, allowedAt));
                throw new OtpCooldownException(
                        "Please wait " + remaining + "s before requesting a new OTP.", remaining);
            }
        }

        user.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        user.setOtpExpiresAt(now.plusMinutes(15));
        user.setOtpSentAt(now);
        User saved = userRepository.save(user);
        emailQueueService.enqueuePasswordResetOtpEmail(saved);
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("No account found for this email"));

        if (user.getAccountStatus() == AccountStatus.DISABLED) {
            throw new IllegalStateException("This account is disabled. Contact your administrator.");
        }

        if (user.getOtpCode() == null || !request.getOtpCode().trim().equals(user.getOtpCode())) {
            throw new IllegalArgumentException("Invalid OTP code.");
        }

        if (user.getOtpExpiresAt() == null || user.getOtpExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalStateException("OTP has expired. Please request a new one.");
        }

        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getNewPassword().length() < 6) {
                throw new IllegalArgumentException("Password must be at least 6 characters.");
            }
            user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        } else if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new IllegalArgumentException("New password (at least 6 characters) is required.");
        }
        user.setEmailVerified(true);
        if (user.getAccountStatus() == AccountStatus.PENDING_ACTIVATION) {
            user.setAccountStatus(AccountStatus.ACTIVE);
        }
        user.setOtpCode(null);
        user.setOtpExpiresAt(null);
        user.setInviteToken(null);
        userRepository.save(user);
    }

    @Override
    @Transactional
    public AuthResponse registerCompanySelfService(SelfRegisterCompanyRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }
        if (companyRepository.existsByEmail(email)) {
            throw new ResourceAlreadyExistsException("Company email already exists");
        }

        Company company = new Company();
        company.setName(request.getCompanyName().trim());
        company.setAddress(request.getCompanyAddress().trim());
        company.setEmail(email);
        company.setCreditBalance(3); // 3 free trial drive credits
        company.setAllowedDomain(extractCorporateDomain(email));
        Company savedCompany = companyRepository.save(company);

        User admin = new User();
        admin.setFullName(request.getFullName().trim());
        admin.setEmail(email);
        admin.setPassword(passwordEncoder.encode(request.getPassword()));
        admin.setRole(Role.COMPANY_ADMIN);
        admin.setCompany(savedCompany);
        admin.setEmailVerified(false);
        admin.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
        admin.setInviteToken(UUID.randomUUID().toString());
        admin.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        admin.setOtpExpiresAt(LocalDateTime.now().plusHours(24));
        admin.setOtpSentAt(LocalDateTime.now());

        User savedAdmin = userRepository.save(admin);
        emailQueueService.enqueueOtpEmail(savedAdmin);
        return buildAuthResponse(null, savedAdmin);
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.INTERVIEWERS, allEntries = true)
    public UserResponse registerMemberByDomain(SelfRegisterUserRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }

        String domain = extractCorporateDomain(email);
        if (domain == null) {
            throw new IllegalArgumentException(
                    "Please use your corporate email domain (public email providers like gmail.com cannot auto-join an organization).");
        }

        Company company = companyRepository.findByAllowedDomainIgnoreCase(domain)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No organization registered with domain @" + domain + ". Ask your admin to invite you or register your company."));

        User member = new User();
        member.setFullName(request.getFullName().trim());
        member.setEmail(email);
        member.setPassword(passwordEncoder.encode(request.getPassword()));
        member.setRole(Role.INTERVIEWER);
        member.setCompany(company);
        member.setEmailVerified(false);
        member.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
        member.setInviteToken(UUID.randomUUID().toString());
        member.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        member.setOtpExpiresAt(LocalDateTime.now().plusHours(24));

        User saved = userRepository.save(member);
        emailQueueService.enqueueAccountInviteEmail(saved, frontendUrl);
        return mapUser(saved);
    }

    @Override
    @Transactional
    public AuthResponse registerCandidateSelfService(SelfRegisterUserRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }

        User candidate = new User();
        candidate.setFullName(request.getFullName().trim());
        candidate.setEmail(email);
        candidate.setPassword(passwordEncoder.encode(request.getPassword()));
        candidate.setRole(Role.CANDIDATE);
        candidate.setEmailVerified(false);
        candidate.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
        candidate.setInviteToken(UUID.randomUUID().toString());
        candidate.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
        candidate.setOtpExpiresAt(LocalDateTime.now().plusHours(24));
        candidate.setOtpSentAt(LocalDateTime.now());

        User saved = userRepository.save(candidate);
        emailQueueService.enqueueOtpEmail(saved);
        return buildAuthResponse(null, saved);
    }

    private String extractCorporateDomain(String email) {
        if (email == null || !email.contains("@")) return null;
        String domain = email.substring(email.indexOf('@') + 1).trim().toLowerCase();
        if (domain.equals("gmail.com") || domain.equals("yahoo.com")
                || domain.equals("outlook.com") || domain.equals("hotmail.com")) {
            return null;
        }
        return domain;
    }

    @Override
    @Transactional
    @CacheEvict(value = CacheConfig.INTERVIEWERS, allEntries = true)
    public UserResponse createInterviewer(CreateUserRequest request) {

        User companyAdmin = getCurrentUser();

        if (companyAdmin.getCompany() == null) {
            throw new IllegalArgumentException("Company admin is not assigned to a company");
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }

        User interviewer = new User();
        interviewer.setFullName(request.getFullName());
        interviewer.setEmail(request.getEmail());
        interviewer.setRole(Role.INTERVIEWER);
        interviewer.setCompany(companyAdmin.getCompany());

        boolean inviteFlow = request.getPassword() == null || request.getPassword().isBlank();
        if (inviteFlow) {
            interviewer.setPassword(null);
            interviewer.setEmailVerified(false);
            interviewer.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
            interviewer.setInviteToken(UUID.randomUUID().toString());
            interviewer.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
            interviewer.setOtpExpiresAt(LocalDateTime.now().plusHours(24));
        } else {
            interviewer.setPassword(passwordEncoder.encode(request.getPassword()));
            interviewer.setEmailVerified(true);
            interviewer.setAccountStatus(AccountStatus.ACTIVE);
        }

        User saved = userRepository.save(interviewer);
        if (inviteFlow) {
            emailQueueService.enqueueAccountInviteEmail(saved, frontendUrl);
        }
        return mapUser(saved);
    }

    @Override
    @Cacheable(value = CacheConfig.INTERVIEWERS, key = "T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName()")
    public java.util.List<UserResponse> getInterviewersForCurrentCompany() {
        User currentUser = getCurrentUser();

        if (currentUser.getCompany() == null) {
            throw new IllegalArgumentException("Current user is not assigned to a company");
        }

        return userRepository.findByCompanyIdAndRole(
                        currentUser.getCompany().getId(),
                        Role.INTERVIEWER
                )
                .stream()
                .map(this::mapUser)
                .toList();
    }

    private User getCurrentUser() {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found"));
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getMyProfile() {
        return mapUser(getCurrentUser());
    }

    @Override
    @Transactional
    public UserResponse updateMyProfile(UpdateProfileRequest request) {
        User user = getCurrentUser();
        user.setFullName(request.getFullName().trim());

        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getNewPassword().length() < 6) {
                throw new IllegalArgumentException("New password must be at least 6 characters.");
            }
            if (user.getPassword() != null && !user.getPassword().isBlank()) {
                if (request.getCurrentPassword() == null || !passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
                    throw new IllegalArgumentException("Current password is incorrect.");
                }
            }
            user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        }

        return mapUser(userRepository.save(user));
    }

    private AuthResponse buildAuthResponse(String token, User user) {

        return AuthResponse.builder()
                .token(token)
                .user(mapUser(user))
                .build();
    }

    private UserResponse mapUser(User user) {

        UserResponse.UserResponseBuilder builder = UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .jobTitle(user.getJobTitle())
                .permissions(new java.util.ArrayList<>(permissionService.resolvePermissions(user)))
                .emailVerified(user.isEmailVerified())
                .accountStatus(user.getAccountStatus());

        if (user.getCompanyRole() != null) {
            builder.customRoleId(user.getCompanyRole().getId());
            builder.customRoleName(user.getCompanyRole().getName());
        }

        if (user.getCompany() != null) {
            builder.companyId(user.getCompany().getId());
            builder.companyName(user.getCompany().getName());
        }

        return builder.build();
    }
}
