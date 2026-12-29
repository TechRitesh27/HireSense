package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.service.BadgeService;
import com.p99softtraining.hiresense.service.DirectoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/badges")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('COMPANY_ADMIN','CANDIDATE')")
public class BadgeController {
    private final BadgeService badges;

    @GetMapping("/mine")
    public BadgeService.Personal mine() { return badges.mine(); }

    @PostMapping("/mine")
    public BadgeService.Personal submit(@Valid @RequestBody BadgeService.Request input) {
        return badges.submit(input);
    }

    @DeleteMapping("/mine/{id}")
    public BadgeService.Personal withdraw(@PathVariable UUID id) { return badges.withdraw(id); }

    @DeleteMapping("/shares/{application}")
    @PreAuthorize("hasRole('CANDIDATE')")
    public BadgeService.Personal unshare(@PathVariable UUID application) { return badges.unshare(application); }

    @GetMapping("/reviews")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BADGE_REVIEWER')")
    public DirectoryService.Page<BadgeService.Review> reviews(@RequestParam(defaultValue="PENDING") String status,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size, @RequestParam(defaultValue="") String q) {
        return badges.queue(status,new DirectoryService.Search(page,size,q));
    }

    @PostMapping("/reviews/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BADGE_REVIEWER')")
    public void decide(@PathVariable UUID id,@Valid @RequestBody BadgeService.Decision decision) {
        badges.decide(id,decision);
    }
}
