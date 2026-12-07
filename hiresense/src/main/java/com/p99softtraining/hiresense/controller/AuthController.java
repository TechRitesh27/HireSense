package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.ActivateAccountRequest;
import com.p99softtraining.hiresense.dto.request.ForgotPasswordRequest;
import com.p99softtraining.hiresense.dto.request.LoginRequest;
import com.p99softtraining.hiresense.dto.request.RegisterRequest;
import com.p99softtraining.hiresense.dto.request.ResendOtpRequest;
import com.p99softtraining.hiresense.dto.request.ResetPasswordRequest;
import com.p99softtraining.hiresense.dto.request.SelfRegisterCompanyRequest;
import com.p99softtraining.hiresense.dto.request.SelfRegisterUserRequest;
import com.p99softtraining.hiresense.dto.response.AuthResponse;
import com.p99softtraining.hiresense.dto.response.UserResponse;
import com.p99softtraining.hiresense.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request
    ) {
        AuthResponse response = userService.register(request);

        return new ResponseEntity<>(
                response,
                HttpStatus.CREATED
        );
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request
            ) {

        AuthResponse response = userService.login(request);

        return ResponseEntity.ok(response);
    }

    @PostMapping("/activate")
    public ResponseEntity<AuthResponse> activateAccount(
            @Valid @RequestBody ActivateAccountRequest request
    ) {
        return ResponseEntity.ok(userService.activateAccount(request));
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<java.util.Map<String, Object>> resendOtp(
            @Valid @RequestBody ResendOtpRequest request
    ) {
        userService.resendOtp(request);
        return ResponseEntity.ok(java.util.Map.of(
                "message", "A new 6-digit verification OTP has been queued for your email.",
                "resendAfterSeconds", 60
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<java.util.Map<String, Object>> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request
    ) {
        userService.requestPasswordReset(request);
        return ResponseEntity.ok(java.util.Map.of(
                "message", "A 6-digit password reset OTP has been sent to your email.",
                "resendAfterSeconds", 60
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<java.util.Map<String, Object>> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request
    ) {
        userService.resetPassword(request);
        return ResponseEntity.ok(java.util.Map.of(
                "message", "Password has been reset successfully. You can now sign in with your new password."
        ));
    }

    @PostMapping("/register-company")
    public ResponseEntity<AuthResponse> registerCompany(
            @Valid @RequestBody SelfRegisterCompanyRequest request
    ) {
        return new ResponseEntity<>(userService.registerCompanySelfService(request), HttpStatus.CREATED);
    }

    @PostMapping("/register-member")
    public ResponseEntity<UserResponse> registerMemberByDomain(
            @Valid @RequestBody SelfRegisterUserRequest request
    ) {
        return new ResponseEntity<>(userService.registerMemberByDomain(request), HttpStatus.CREATED);
    }

    @PostMapping("/register-candidate")
    public ResponseEntity<AuthResponse> registerCandidate(
            @Valid @RequestBody SelfRegisterUserRequest request
    ) {
        return new ResponseEntity<>(userService.registerCandidateSelfService(request), HttpStatus.CREATED);
    }
}
