package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.enums.AccountStatus;
import com.p99softtraining.hiresense.enums.Role;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.UUID;

@Getter
@Builder
public class UserResponse {

    private UUID id;

    private String fullName;

    private String email;

    private Role role;

    private UUID companyId;

    private String companyName;

    private UUID customRoleId;

    private String customRoleName;

    private String jobTitle;

    private List<String> permissions;

    private boolean emailVerified;

    private AccountStatus accountStatus;
}
