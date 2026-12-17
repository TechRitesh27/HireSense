package com.p99softtraining.hiresense.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * In-memory tiered API rate limiter to protect backend availability, AI/LLM endpoints,
 * code execution, and auth/OTP flows from abuse or runaway client loops.
 */
@Slf4j
@Component
public class ApiRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L; // 1-minute fixed window
    private static final int MAX_ENTRIES_BEFORE_CLEANUP = 5_000;

    private record LimitTier(String name, int maxRequestsPerMinute) {}

    private static final LimitTier TIER_AUTH_OTP = new LimitTier("AUTH_OTP", 15);
    private static final LimitTier TIER_EXPENSIVE_AI_EXEC = new LimitTier("AI_EXEC", 20);
    private static final LimitTier TIER_UPLOAD_IMPORT = new LimitTier("UPLOAD", 25);
    private static final LimitTier TIER_GENERAL = new LimitTier("GENERAL", 120);

    private static final class WindowCounter {
        volatile long windowStartMs;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long windowStartMs) {
            this.windowStartMs = windowStartMs;
        }
    }

    private final ConcurrentHashMap<String, WindowCounter> buckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (HttpMethod.OPTIONS.matches(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (path == null || !path.startsWith("/api/") || "/api/v1/public/health".equals(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        LimitTier tier = resolveTier(path);
        String actorKey = resolveActorKey(request);
        String bucketKey = tier.name() + ":" + actorKey;

        long now = System.currentTimeMillis();
        if (buckets.size() > MAX_ENTRIES_BEFORE_CLEANUP) {
            cleanupExpired(now);
        }

        WindowCounter counter = buckets.compute(bucketKey, (k, existing) -> {
            if (existing == null || (now - existing.windowStartMs) >= WINDOW_MILLIS) {
                return new WindowCounter(now);
            }
            return existing;
        });

        int currentCount = counter.count.incrementAndGet();
        long resetSeconds = Math.max(1L, ((counter.windowStartMs + WINDOW_MILLIS) - now + 999L) / 1000L);
        int remaining = Math.max(0, tier.maxRequestsPerMinute() - currentCount);

        response.setHeader("X-RateLimit-Limit", String.valueOf(tier.maxRequestsPerMinute()));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(remaining));
        response.setHeader("X-RateLimit-Reset", String.valueOf(resetSeconds));

        if (currentCount > tier.maxRequestsPerMinute()) {
            log.warn("Rate limit exceeded [tier={}, actor={}, path={}, count={}/{}]",
                    tier.name(), actorKey, path, currentCount, tier.maxRequestsPerMinute());
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(resetSeconds));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write(
                    "{\"status\":429,\"error\":\"Too Many Requests\"," +
                    "\"message\":\"Too many requests in a short time. Please wait " + resetSeconds + " seconds and try again.\"," +
                    "\"retryAfterSeconds\":" + resetSeconds + "}"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private LimitTier resolveTier(String path) {
        if (path.startsWith("/api/v1/auth/")
                || path.contains("/otp")
                || path.startsWith("/api/v1/public/register")) {
            return TIER_AUTH_OTP;
        }
        if (path.contains("ai-interview")
                || path.contains("generate-questions")
                || path.contains("generate-assessment")
                || path.contains("generate-draft")
                || path.contains("ats/recalculate")
                || path.contains("ats-filter")
                || path.contains("run-code")
                || path.contains("suggest-skills")
                || path.contains("parse-resume")) {
            return TIER_EXPENSIVE_AI_EXEC;
        }
        if (path.contains("/upload") || path.contains("/import") || path.contains("/resume")) {
            return TIER_UPLOAD_IMPORT;
        }
        return TIER_GENERAL;
    }

    private String resolveActorKey(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && auth.getName() != null
                && !"anonymousUser".equals(auth.getName())) {
            return "user:" + auth.getName();
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return "ip:" + forwarded.split(",")[0].trim();
        }
        return "ip:" + request.getRemoteAddr();
    }

    private void cleanupExpired(long now) {
        for (Map.Entry<String, WindowCounter> entry : buckets.entrySet()) {
            if ((now - entry.getValue().windowStartMs) >= WINDOW_MILLIS) {
                buckets.remove(entry.getKey(), entry.getValue());
            }
        }
    }
}
