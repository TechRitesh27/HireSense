package com.p99softtraining.hiresense.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.*;

public record CareerDetails(
        @Size(max=100, message="Keep your target role under 101 characters.") String targetRole,
        @Size(max=600, message="Keep your summary within 600 characters.") String summary,
        @Size(max=15, message="Choose up to 15 skills.") List<@Size(max=45, message="Keep each skill within 45 characters.") String> skills,
        @Size(max=100, message="Use up to 100 characters for your city or region.") String location,
        @Pattern(regexp="|Remote|Hybrid|On-site|Flexible",message="Choose a work arrangement.") String workMode,
        @Pattern(regexp="|Immediately|Within 2 weeks|Within a month|Within 2 months|Within 3 months|By agreement",
                message="Choose when you can start.") String availability,
        @Size(max=400, message="Use up to 400 characters for your project.") String project,
        String portfolioUrl,
        String linkedInUrl) {

    public CareerDetails {
        targetRole = clean(targetRole);
        summary = clean(summary);
        location = clean(location);
        workMode = clean(workMode);
        availability = clean(availability);
        project = clean(project);
        portfolioUrl = clean(portfolioUrl);
        linkedInUrl = clean(linkedInUrl);
        Map<String,String> unique = new LinkedHashMap<>();
        if (skills != null) {
            for (String skill : skills) {
                String name = clean(skill);
                if (!name.isEmpty()) unique.putIfAbsent(name.toLowerCase(Locale.ROOT),name);
            }
        }
        skills = List.copyOf(unique.values());
    }

    private static String clean(String text) { return text == null ? "" : text.strip(); }

    @JsonIgnore
    @AssertTrue(message="Enter a valid HTTPS portfolio link and a LinkedIn profile link, or leave them blank.")
    public boolean isValidLinks() {
        return validLink(portfolioUrl,false) && validLink(linkedInUrl,true);
    }

    private static boolean validLink(String value,boolean linkedin) {
        if (value.isEmpty()) return true;
        if (value.length() > 500) return false;
        try {
            URI uri = URI.create(value);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getPort() > 65535) return false;
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            return !linkedin || ((host.equals("linkedin.com") || host.endsWith(".linkedin.com"))
                    && uri.getPath().matches("/in/[^/]+/?"));
        } catch (IllegalArgumentException e) { return false; }
    }
}
