package com.p99softtraining.hiresense.service;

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

public interface UserService {
    AuthResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest loginRequest);

    AuthResponse activateAccount(ActivateAccountRequest request);

    void resendOtp(ResendOtpRequest request);

    void requestPasswordReset(ForgotPasswordRequest request);

    void resetPassword(ResetPasswordRequest request);

    AuthResponse registerCompanySelfService(SelfRegisterCompanyRequest request);

    UserResponse registerMemberByDomain(SelfRegisterUserRequest request);

    AuthResponse registerCandidateSelfService(SelfRegisterUserRequest request);

    UserResponse createInterviewer(CreateUserRequest request);

    java.util.List<UserResponse> getInterviewersForCurrentCompany();

    UserResponse getMyProfile();

    UserResponse updateMyProfile(UpdateProfileRequest request);
}
