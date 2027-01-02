package com.p99softtraining.hiresense.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared helper for stripping rich-text HTML from job descriptions and
 * extracting/searching skills deterministically without hallucinating unrelated skills.
 */
public final class SkillSuggestionSupport {

    private static final Pattern BLOCK_BREAKS = Pattern.compile("(?i)<\\s*(br\\s*/?|/p|/div|/li|/h[1-6]|/tr|/blockquote)\\s*>");
    private static final Pattern LIST_ITEM_OPEN = Pattern.compile("(?i)<\\s*li[^>]*>");
    private static final Pattern ALL_TAGS = Pattern.compile("<[^>]+>");
    private static final Pattern MULTI_BLANK_LINES = Pattern.compile("\\n{3,}");
    private static final Pattern MULTI_SPACES = Pattern.compile("[ \\t\\x0B\\f\\r]+");

    /**
     * Broad multi-domain taxonomy (Engineering, Frontend, Backend, Mobile, Cloud/DevOps,
     * Data/AI/ML, QA, Design, Product, Marketing, Sales, HR, Finance, Operations).
     * Canonical label -> optional aliases.
     */
    private static final List<SkillEntry> TAXONOMY = List.of(
            // Languages
            entry("Java", "core java", "java 8", "java 11", "java 17", "java 21"),
            entry("Python", "python3", "py"),
            entry("JavaScript", "js", "ecmascript", "es6"),
            entry("TypeScript", "ts"),
            entry("C++", "cpp"),
            entry("C#", "csharp", "c sharp"),
            entry("C"),
            entry("Go", "golang"),
            entry("Rust"),
            entry("Kotlin"),
            entry("Swift"),
            entry("PHP"),
            entry("Ruby"),
            entry("Scala"),
            entry("R"),
            entry("Dart"),
            entry("Perl"),
            entry("SQL"),
            entry("PL/SQL", "plsql"),
            entry("Bash", "shell scripting", "shell"),
            entry("PowerShell"),
            entry("MATLAB"),
            entry("Objective-C"),
            entry("Solidity"),
            entry("Groovy"),

            // Backend & Frameworks
            entry("Spring Boot", "springboot"),
            entry("Spring Framework", "spring mvc", "spring"),
            entry("Spring Security"),
            entry("Hibernate"),
            entry("JPA", "spring data jpa"),
            entry("Maven"),
            entry("Gradle"),
            entry("Node.js", "nodejs", "node"),
            entry("Express.js", "expressjs", "express"),
            entry("NestJS", "nest.js"),
            entry("Django"),
            entry("Flask"),
            entry("FastAPI"),
            entry("Ruby on Rails", "rails"),
            entry("Laravel"),
            entry("Symfony"),
            entry(".NET", "dotnet", ".net core", "asp.net", "asp.net core"),
            entry("GraphQL"),
            entry("REST API", "rest apis", "restful", "restful apis", "rest"),
            entry("gRPC"),
            entry("SOAP"),
            entry("Microservices", "microservice"),
            entry("Event-Driven Architecture"),
            entry("Apache Kafka", "kafka"),
            entry("RabbitMQ"),
            entry("Redis"),
            entry("WebSockets", "websocket"),
            entry("OAuth 2.0", "oauth2", "oauth"),
            entry("JWT", "json web token"),
            entry("SAML"),
            entry("Keycloak"),
            entry("Okta"),

            // Frontend & Mobile
            entry("React", "react.js", "reactjs"),
            entry("Next.js", "nextjs"),
            entry("Angular", "angularjs"),
            entry("Vue.js", "vuejs", "vue"),
            entry("Nuxt.js", "nuxt"),
            entry("Svelte"),
            entry("HTML", "html5"),
            entry("CSS", "css3"),
            entry("Sass", "scss"),
            entry("Tailwind CSS", "tailwindcss", "tailwind"),
            entry("Bootstrap"),
            entry("Material UI", "mui"),
            entry("Redux", "redux toolkit"),
            entry("Zustand"),
            entry("Webpack"),
            entry("Vite"),
            entry("Storybook"),
            entry("React Native"),
            entry("Flutter"),
            entry("Android", "android sdk"),
            entry("iOS", "ios sdk"),
            entry("SwiftUI"),
            entry("Jetpack Compose"),
            entry("Responsive Design"),
            entry("Web Accessibility", "wcag", "a11y"),
            entry("Progressive Web Apps", "pwa"),

            // Databases & Storage
            entry("PostgreSQL", "postgres"),
            entry("MySQL"),
            entry("MariaDB"),
            entry("MongoDB", "mongo"),
            entry("Oracle DB", "oracle database", "oracle"),
            entry("SQL Server", "mssql", "ms sql"),
            entry("SQLite"),
            entry("DynamoDB"),
            entry("Cassandra"),
            entry("Firestore"),
            entry("Supabase"),
            entry("Firebase"),
            entry("Elasticsearch", "elastic search"),
            entry("OpenSearch"),
            entry("Neo4j"),
            entry("ClickHouse"),
            entry("Snowflake"),
            entry("BigQuery"),
            entry("Amazon Redshift", "redshift"),
            entry("Databricks"),
            entry("Flyway"),
            entry("Liquibase"),

            // Cloud, DevOps & SRE
            entry("AWS", "amazon web services"),
            entry("EC2"),
            entry("S3", "amazon s3"),
            entry("AWS Lambda", "lambda"),
            entry("ECS"),
            entry("EKS"),
            entry("RDS"),
            entry("CloudFormation"),
            entry("Azure", "microsoft azure"),
            entry("GCP", "google cloud", "google cloud platform"),
            entry("Docker", "containerization"),
            entry("Kubernetes", "k8s"),
            entry("Helm"),
            entry("Terraform"),
            entry("Ansible"),
            entry("Puppet"),
            entry("Chef"),
            entry("Jenkins"),
            entry("GitHub Actions"),
            entry("GitLab CI", "gitlab"),
            entry("CircleCI"),
            entry("Azure DevOps"),
            entry("CI/CD", "cicd", "continuous integration", "continuous delivery"),
            entry("Git"),
            entry("GitHub"),
            entry("Bitbucket"),
            entry("Linux", "unix"),
            entry("Nginx"),
            entry("Apache"),
            entry("Prometheus"),
            entry("Grafana"),
            entry("Datadog"),
            entry("ELK Stack", "logstash", "kibana"),
            entry("New Relic"),
            entry("Sentry"),
            entry("OpenTelemetry"),
            entry("Site Reliability Engineering", "sre"),
            entry("Infrastructure as Code", "iac"),
            entry("Cloud Security"),
            entry("DevSecOps"),

            // Data, Analytics & AI/ML
            entry("Machine Learning", "ml"),
            entry("Deep Learning"),
            entry("Artificial Intelligence", "ai"),
            entry("Generative AI", "genai", "gen ai"),
            entry("LLMs", "llm", "large language models"),
            entry("RAG", "retrieval augmented generation"),
            entry("LangChain"),
            entry("Prompt Engineering"),
            entry("NLP", "natural language processing"),
            entry("Computer Vision", "opencv"),
            entry("TensorFlow"),
            entry("PyTorch"),
            entry("Scikit-learn", "sklearn"),
            entry("Keras"),
            entry("Pandas"),
            entry("NumPy"),
            entry("Hugging Face"),
            entry("Apache Spark", "pyspark", "spark"),
            entry("Apache Airflow", "airflow"),
            entry("dbt"),
            entry("ETL", "elt", "data pipeline", "data pipelines"),
            entry("Data Warehousing", "data warehouse"),
            entry("Data Modeling"),
            entry("Data Engineering"),
            entry("Data Analysis", "data analytics"),
            entry("Power BI", "powerbi"),
            entry("Tableau"),
            entry("Looker"),
            entry("Microsoft Excel", "excel", "pivot tables", "vlookup"),
            entry("Statistics", "statistical analysis"),
            entry("A/B Testing"),
            entry("MLOps"),
            entry("Hadoop"),

            // QA & Testing
            entry("Selenium"),
            entry("Cypress"),
            entry("Playwright"),
            entry("Appium"),
            entry("JUnit"),
            entry("Mockito"),
            entry("TestNG"),
            entry("Jest"),
            entry("Pytest"),
            entry("Postman"),
            entry("REST Assured"),
            entry("JMeter"),
            entry("k6"),
            entry("Load Testing", "performance testing"),
            entry("Manual Testing"),
            entry("Automation Testing", "test automation"),
            entry("API Testing"),
            entry("Unit Testing"),
            entry("Integration Testing"),
            entry("Regression Testing"),
            entry("BDD", "cucumber"),
            entry("TDD"),
            entry("SonarQube"),

            // Core CS & Architecture
            entry("Data Structures", "dsa", "data structures and algorithms"),
            entry("Algorithms"),
            entry("OOP", "object-oriented programming", "object oriented programming"),
            entry("System Design"),
            entry("Distributed Systems"),
            entry("Multithreading", "concurrency"),
            entry("Design Patterns"),
            entry("SOLID Principles"),
            entry("Networking", "tcp/ip", "http"),
            entry("Cybersecurity", "information security", "infosec"),
            entry("OWASP"),
            entry("Penetration Testing", "pentesting"),
            entry("IAM"),
            entry("Encryption"),

            // Product, Project & Design
            entry("Product Management"),
            entry("Product Strategy"),
            entry("Roadmapping"),
            entry("Agile", "agile methodology"),
            entry("Scrum"),
            entry("Kanban"),
            entry("JIRA"),
            entry("Confluence"),
            entry("Trello"),
            entry("Asana"),
            entry("Notion"),
            entry("Figma"),
            entry("Adobe XD"),
            entry("Sketch"),
            entry("Photoshop", "adobe photoshop"),
            entry("Illustrator", "adobe illustrator"),
            entry("Canva"),
            entry("UI Design", "ui/ux", "ui ux"),
            entry("UX Design", "user experience"),
            entry("UX Research", "user research"),
            entry("Wireframing"),
            entry("Prototyping"),
            entry("Design Systems"),
            entry("Stakeholder Management"),
            entry("Requirements Gathering"),
            entry("User Stories"),
            entry("Project Management"),
            entry("Risk Management"),
            entry("PMP"),

            // Sales, Marketing, HR, Finance & Operations
            entry("Salesforce"),
            entry("HubSpot"),
            entry("CRM"),
            entry("B2B Sales"),
            entry("Lead Generation"),
            entry("Cold Calling"),
            entry("Negotiation"),
            entry("Account Management"),
            entry("Business Development"),
            entry("Customer Success"),
            entry("Customer Support"),
            entry("Zendesk"),
            entry("SEO", "search engine optimization"),
            entry("SEM", "google ads", "ppc"),
            entry("Content Marketing"),
            entry("Social Media Marketing"),
            entry("Email Marketing"),
            entry("Performance Marketing"),
            entry("Digital Marketing"),
            entry("Google Analytics", "ga4"),
            entry("Copywriting"),
            entry("Brand Management"),
            entry("Public Relations"),
            entry("Recruitment", "talent acquisition"),
            entry("Sourcing"),
            entry("HR Operations"),
            entry("Employee Engagement"),
            entry("Payroll"),
            entry("Compensation & Benefits"),
            entry("HRIS"),
            entry("Workday"),
            entry("SAP"),
            entry("ERP"),
            entry("Accounting"),
            entry("Financial Analysis"),
            entry("Financial Modeling"),
            entry("Budgeting"),
            entry("Forecasting"),
            entry("Auditing"),
            entry("Taxation", "gst"),
            entry("Tally"),
            entry("QuickBooks"),
            entry("Supply Chain"),
            entry("Logistics"),
            entry("Procurement"),
            entry("Operations Management"),
            entry("Vendor Management"),
            entry("Compliance"),
            entry("Legal Research"),
            entry("Contract Management"),
            entry("Technical Writing"),
            entry("Documentation"),
            entry("Communication", "written communication", "verbal communication"),
            entry("Problem Solving"),
            entry("Analytical Thinking"),
            entry("Leadership"),
            entry("Team Collaboration", "collaboration"),
            entry("Time Management"),
            entry("Presentation Skills"),
            entry("Adaptability"),
            entry("Critical Thinking"),
            entry("Attention to Detail"),
            entry("Conflict Resolution"),
            entry("Mentoring")
    );

    private record SkillEntry(String label, List<Pattern> patterns, List<String> searchTerms) {}

    private static SkillEntry entry(String label, String... aliases) {
        List<String> terms = new ArrayList<>();
        terms.add(label);
        for (String a : aliases) {
            if (a != null && !a.isBlank()) {
                terms.add(a);
            }
        }
        List<Pattern> patterns = terms.stream()
                .map(SkillSuggestionSupport::buildWordBoundaryPattern)
                .toList();
        List<String> lowered = terms.stream()
                .map(t -> t.toLowerCase(Locale.ROOT))
                .toList();
        return new SkillEntry(label, patterns, lowered);
    }

    private static Pattern buildWordBoundaryPattern(String term) {
        String escaped = Pattern.quote(term.trim());
        // Careful boundary so symbols like C++, C#, .NET, CI/CD, Node.js, PL/SQL match accurately
        // while single-letter skills like "C" or "R" do not match inside random words or "C++"/"C#".
        if (term.equalsIgnoreCase("C")) {
            return Pattern.compile("(?<![a-zA-Z0-9_+#])C(?![a-zA-Z0-9_+#/.-])");
        }
        if (term.equalsIgnoreCase("R")) {
            return Pattern.compile("(?<![a-zA-Z0-9_])R(?![a-zA-Z0-9_+#.-])");
        }
        if (term.equalsIgnoreCase("Go")) {
            return Pattern.compile("(?<![a-zA-Z0-9_])(?:Go|Golang)(?![a-zA-Z0-9_])");
        }
        return Pattern.compile("(?i)(?<![a-zA-Z0-9])" + escaped + "(?![a-zA-Z0-9+#])");
    }

    private SkillSuggestionSupport() {}

    /**
     * Converts rich-text HTML into readable plain text, preserving line breaks and bullet markers.
     */
    public static String toPlainText(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        if (input.indexOf('<') < 0 && input.indexOf('&') < 0) {
            return input.trim();
        }
        String text = LIST_ITEM_OPEN.matcher(input).replaceAll("\n- ");
        text = BLOCK_BREAKS.matcher(text).replaceAll("\n");
        text = ALL_TAGS.matcher(text).replaceAll(" ");
        text = text
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&#x27;", "'");
        text = MULTI_SPACES.matcher(text).replaceAll(" ");
        text = text.replaceAll(" *\\n *", "\n");
        text = MULTI_BLANK_LINES.matcher(text).replaceAll("\n\n");
        return text.trim();
    }

    /**
     * Extracts skills explicitly present in the provided role title and job description.
     * Orders matches by title appearance first, then by position of first occurrence in the JD.
     */
    public static List<String> extractFromJobText(String title, String jobDescription, int limit) {
        String plainTitle = toPlainText(title);
        String plainJd = toPlainText(jobDescription);
        String combined = (plainTitle + "\n" + plainJd).trim();
        if (combined.isEmpty()) {
            return List.of();
        }

        record ScoredSkill(String label, int score, int firstPos) {}
        List<ScoredSkill> matches = new ArrayList<>();

        for (SkillEntry entry : TAXONOMY) {
            int titleMatch = firstMatchIndex(entry, plainTitle);
            int jdMatch = firstMatchIndex(entry, plainJd);
            if (titleMatch < 0 && jdMatch < 0) {
                continue;
            }
            // Prefer exact matches in title first, then earlier JD appearances
            int score = (titleMatch >= 0 ? 100 : 0) + (jdMatch >= 0 ? 10 : 0);
            int firstPos = titleMatch >= 0 ? titleMatch : (plainTitle.length() + 1 + jdMatch);
            matches.add(new ScoredSkill(entry.label(), score, firstPos));
        }

        matches.sort((a, b) -> {
            int cmp = Integer.compare(b.score(), a.score());
            return cmp != 0 ? cmp : Integer.compare(a.firstPos(), b.firstPos());
        });

        Map<String, String> out = new LinkedHashMap<>();
        for (ScoredSkill s : matches) {
            out.putIfAbsent(s.label().toLowerCase(Locale.ROOT), s.label());
            if (out.size() >= limit) break;
        }
        return new ArrayList<>(out.values());
    }

    /**
     * Searches the built-in taxonomy for skills matching a user-typed query.
     * Ranks exact matches first, then prefix matches, then substring matches.
     */
    public static List<String> searchTaxonomy(String query, int limit) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        String q = query.trim().toLowerCase(Locale.ROOT);
        List<String> exact = new ArrayList<>();
        List<String> prefix = new ArrayList<>();
        List<String> contains = new ArrayList<>();

        for (SkillEntry entry : TAXONOMY) {
            String labelLower = entry.label().toLowerCase(Locale.ROOT);
            if (labelLower.equals(q) || entry.searchTerms().stream().anyMatch(t -> t.equals(q))) {
                exact.add(entry.label());
            } else if (labelLower.startsWith(q) || entry.searchTerms().stream().anyMatch(t -> t.startsWith(q))) {
                prefix.add(entry.label());
            } else if (labelLower.contains(q) || entry.searchTerms().stream().anyMatch(t -> t.contains(q))) {
                contains.add(entry.label());
            }
        }

        Map<String, String> out = new LinkedHashMap<>();
        for (String s : exact) out.putIfAbsent(s.toLowerCase(Locale.ROOT), s);
        for (String s : prefix) out.putIfAbsent(s.toLowerCase(Locale.ROOT), s);
        for (String s : contains) out.putIfAbsent(s.toLowerCase(Locale.ROOT), s);
        return out.values().stream().limit(limit).toList();
    }

    /**
     * Cleans a skill token returned by AI, DB history, or external taxonomy API.
     */
    public static String cleanSkill(String raw) {
        if (raw == null) return null;
        String clean = toPlainText(raw).replaceAll("\\s+", " ").trim();
        if (clean.isEmpty() || clean.length() > 45 || clean.contains("(") || clean.contains(")")) {
            return null;
        }
        return clean;
    }

    private static int firstMatchIndex(SkillEntry entry, String text) {
        if (text == null || text.isEmpty()) return -1;
        int best = -1;
        for (Pattern p : entry.patterns()) {
            Matcher m = p.matcher(text);
            if (m.find()) {
                int idx = m.start();
                if (best < 0 || idx < best) {
                    best = idx;
                }
            }
        }
        return best;
    }
}
