package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.config.CacheConfig;
import com.p99softtraining.hiresense.dto.request.CreateCompanyRequest;
import com.p99softtraining.hiresense.dto.request.CreateUserRequest;
import com.p99softtraining.hiresense.dto.response.CompanyResponse;
import com.p99softtraining.hiresense.dto.response.UserResponse;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.AccountStatus;
import com.p99softtraining.hiresense.enums.Role;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CompanyRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.service.CompanyService;
import com.p99softtraining.hiresense.service.EmailQueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CompanyServiceImpl implements CompanyService {

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailQueueService emailQueueService;

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Override
    @CacheEvict(value = CacheConfig.COMPANIES, allEntries = true)
    public CompanyResponse createCompany(CreateCompanyRequest request) {
        if (companyRepository.existsByEmail(request.getEmail())) {
            throw new ResourceAlreadyExistsException("Company email already exists");
        }

        Company company = new Company();
        company.setName(request.getName());
        company.setAddress(request.getAddress());
        company.setEmail(request.getEmail());
        company.setAllowedDomain(extractCorporateDomain(request.getEmail()));

        return mapCompany(companyRepository.save(company));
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
    public UserResponse createCompanyAdmin(UUID companyId, CreateUserRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ResourceAlreadyExistsException("Email already exists");
        }

        User user = new User();
        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setRole(Role.COMPANY_ADMIN);
        user.setCompany(company);

        boolean inviteFlow = request.getPassword() == null || request.getPassword().isBlank();
        if (inviteFlow) {
            user.setPassword(null);
            user.setEmailVerified(false);
            user.setAccountStatus(AccountStatus.PENDING_ACTIVATION);
            user.setInviteToken(UUID.randomUUID().toString());
            user.setOtpCode(String.format("%06d", SECURE_RANDOM.nextInt(1_000_000)));
            user.setOtpExpiresAt(LocalDateTime.now().plusHours(24));
        } else {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
            user.setEmailVerified(true);
            user.setAccountStatus(AccountStatus.ACTIVE);
        }

        User saved = userRepository.save(user);
        if (inviteFlow) {
            emailQueueService.enqueueAccountInviteEmail(saved, frontendUrl);
        }
        return mapUser(saved);
    }

    @Override
    @Cacheable(value = CacheConfig.COMPANIES)
    public List<CompanyResponse> getAllCompanies() {
        return companyRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::mapCompany)
                .toList();
    }

    @Override
    public List<UserResponse> getAdminsForCompany(UUID companyId) {
        companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));

        return userRepository.findByCompanyIdAndRole(companyId, Role.COMPANY_ADMIN)
                .stream()
                .map(this::mapUser)
                .toList();
    }

    private CompanyResponse mapCompany(Company company) {
        return CompanyResponse.builder()
                .id(company.getId())
                .name(company.getName())
                .address(company.getAddress())
                .email(company.getEmail())
                .build();
    }

    private UserResponse mapUser(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .companyId(user.getCompany().getId())
                .companyName(user.getCompany().getName())
                .emailVerified(user.isEmailVerified())
                .accountStatus(user.getAccountStatus())
                .build();
    }
}
