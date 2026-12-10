package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.service.ActivityLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/activity-logs")
@PreAuthorize("hasRole('COMPANY_ADMIN')")
@RequiredArgsConstructor
public class ActivityLogController {

    private final ActivityLogService activityLogService;

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listLogs(
            @RequestParam(required = false) String category
    ) {
        return ResponseEntity.ok(activityLogService.listCompanyLogs(category));
    }
}
