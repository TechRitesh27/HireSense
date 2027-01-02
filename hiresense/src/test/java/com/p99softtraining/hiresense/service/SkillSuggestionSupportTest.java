package com.p99softtraining.hiresense.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SkillSuggestionSupportTest {

    @Test
    void extractsOnlySkillsPresentInRichHtmlJobDescription() {
        String jd = """
                <h2>Senior Java Backend Engineer</h2>
                <p>We are looking for an engineer experienced with <strong>Spring Boot</strong>,
                <mark style="background-color: #fef08a">PostgreSQL</mark>, and <em>Apache Kafka</em>.</p>
                <ul>
                  <li>Build scalable <b>REST APIs</b> and Microservices</li>
                  <li>Deploy containers using Docker and Kubernetes on AWS</li>
                </ul>
                """;

        List<String> skills = SkillSuggestionSupport.extractFromJobText("Java Backend Engineer", jd, 12);

        assertThat(skills).contains("Java", "Spring Boot", "PostgreSQL", "Apache Kafka", "Docker", "Kubernetes", "AWS");
        assertThat(skills).doesNotContain("C++", "Python", "HTML", "PHP", "Ruby");
    }

    @Test
    void extractsNonTechSkillsAccurately() {
        String jd = "<p>Lead B2B Sales using <b>Salesforce</b> and HubSpot CRM. Strong negotiation and lead generation skills.</p>";

        List<String> skills = SkillSuggestionSupport.extractFromJobText("Sales Executive", jd, 12);

        assertThat(skills).contains("B2B Sales", "Salesforce", "HubSpot", "CRM", "Negotiation", "Lead Generation");
        assertThat(skills).doesNotContain("C++", "Python", "HTML", "Java");
    }

    @Test
    void doesNotMatchSingleLetterSkillsInsideUnrelatedWords() {
        String jd = "Strong communication, creativity, collaboration and marketing strategy skills.";

        List<String> skills = SkillSuggestionSupport.extractFromJobText("Brand Manager", jd, 12);

        assertThat(skills).doesNotContain("C", "R", "C++", "Python", "HTML", "Go");
    }

    @Test
    void matchesSpecialSymbolSkillsWhenPresent() {
        String jd = "Hands-on experience in C++, C#, .NET Core, Node.js, and CI/CD pipelines.";

        List<String> skills = SkillSuggestionSupport.extractFromJobText("Systems Engineer", jd, 12);

        assertThat(skills).contains("C++", "C#", ".NET", "Node.js", "CI/CD");
    }

    @Test
    void searchesTaxonomyWithExactAndPrefixPriority() {
        List<String> reactResults = SkillSuggestionSupport.searchTaxonomy("react", 10);
        assertThat(reactResults).startsWith("React");
        assertThat(reactResults).contains("React Native");

        List<String> springResults = SkillSuggestionSupport.searchTaxonomy("spring", 10);
        assertThat(springResults).contains("Spring Boot", "Spring Framework", "Spring Security");

        List<String> figmaResults = SkillSuggestionSupport.searchTaxonomy("fig", 10);
        assertThat(figmaResults).contains("Figma");
    }

    @Test
    void stripsHtmlTagsAndPreservesReadableBreaks() {
        String html = "<h3>Role</h3><p>Build <b>APIs</b> &amp; services</p><ul><li>Java</li><li>SQL</li></ul>";
        String plain = SkillSuggestionSupport.toPlainText(html);

        assertThat(plain).contains("Role");
        assertThat(plain).contains("Build APIs & services");
        assertThat(plain).contains("- Java");
        assertThat(plain).contains("- SQL");
        assertThat(plain).doesNotContain("<h3>", "<b>", "<ul>", "<li>");
    }
}
