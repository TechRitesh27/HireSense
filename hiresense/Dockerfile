# ── Stage 1: Build ──────────────────────────────────────────────────────────
FROM maven:3.9.6-eclipse-temurin-21 AS builder

WORKDIR /app

# Copy pom.xml first and download dependencies (cached layer)
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source and build, skipping tests (tests require DB)
COPY src ./src
RUN mvn package -DskipTests -B

# ── Stage 2: Runtime (JDK + Python + Node + G++ for candidate code runner) ───
FROM eclipse-temurin:21-jdk-jammy

RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 nodejs g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Create non-root user for security
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

# Copy the fat JAR from the build stage
COPY --from=builder /app/target/hiresense-0.0.1-SNAPSHOT.jar app.jar

# Set ownership and writable uploads directory for non-root appuser
RUN mkdir -p /app/uploads/resumes && chown -R appuser:appgroup /app/app.jar /app/uploads

USER appuser

EXPOSE 8080

# Use docker profile — overrides local profile
ENTRYPOINT ["java", "-Dspring.profiles.active=docker", "-jar", "app.jar"]
