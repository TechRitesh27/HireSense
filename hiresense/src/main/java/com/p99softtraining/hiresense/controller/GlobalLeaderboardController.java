package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.service.GlobalReputationService;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class GlobalLeaderboardController {

    private final GlobalReputationService reputationService;
    private final SecurityService securityService;

    @GetMapping("/candidate/reputation")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<Map<String, Object>> getMyReputation() {
        User user = securityService.getCurrentUser();
        return ResponseEntity.ok(reputationService.getMyReputation(user));
    }

    @GetMapping("/leaderboard/talent")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getGlobalTalentLeaderboard(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int minPoints
    ) {
        return ResponseEntity.ok(reputationService.getGlobalLeaderboard(search, minPoints));
    }
}
