# Coding rounds and document requests

## Run coding tests

The backend calls the Docker CLI with a fixed language toolchain for each case. The development setup uses the current Docker context. Prepare these images on the execution engine before opening a round.

```sh
docker pull maven:3.9.6-eclipse-temurin-21
docker pull python:3.12-alpine
docker pull node:20-alpine
docker pull gcc:14-bookworm
```

For the containerized backend, use the optional Compose override from the repository root. Set `CODING_DOCKER_HOST` to a dedicated Linux runner engine such as `tcp://runner.example.test:2376`. Set `CODING_CERT_DIR` to an absolute directory outside the project containing the Docker client's ca.pem, cert.pem and key.pem. The backend user needs read access to those files.

```sh
docker compose -f docker-compose.yml -f compose.runner.yml up --build
```

Use a separate execution host for untrusted workloads. Docker control credentials give access to the engine. Keep them off the candidate containers and avoid sharing the application server's Docker socket. Each run uses an unprivileged user, a read-only filesystem, a temporary work area, no network and bounded CPU, memory, time, output and processes. When the runner is unavailable, submissions are still accepted and the reviewer can retry later.

## Review a coding round

1. In Rounds & Tests, configure a coding test. Generated problems include two examples and at least four hidden tests. Check AI-generated expected answers, constraints and the review notes before inviting candidates. Use distinct inputs. The editor accepts up to 12 tests per question, with up to four examples.
2. Select a function input format. Supported functions return a signed 32-bit integer. Arrays use space-separated integers on one line. For array and target, enter the target on the next line. Text accepts a single line of printable ASCII. Full program mode retains custom input and output for other formats and older questions.
3. Candidates write the body only for function questions. Each problem submits the selected language's draft. Switching questions and languages preserves edits while the page stays open.
4. Under Record Scores, choose Answers. Run all tests or opt into an AI comparison. The AI receives the problem, reviewer guide, code, language and pass counts. Check the estimate against the code. It cannot prove an optimal solution. The report is generated on demand. Old submissions without snapshots have manual code review only.
5. Tests compare trimmed standard output exactly. Each case within a problem has equal weight. Each coding problem and the multiple-choice section each contribute one equal share of the draft. A reviewer may adjust the score before saving. Mixed and coding tests wait for human review.

## Request documents

From Candidates, select Request documents. The count covers the entire drive, including all pages. Rejected applicants are optional. Existing cases are preserved. Confirm the types of documents needed. This creates portal requests without emailing candidates or marking documents verified.

New PDF and DOCX uploads are limited to 5 MB and stored in PostgreSQL behind authenticated download routes. Existing uploads retain their original storage. Review proof in the candidate's verification tab. Restrict access to authorized reviewers and plan storage capacity, retention and file scanning before broad rollout.

Flyway V41 adds the submitted answer snapshot. V42 adds private verification files. The updated client sends verification files as multipart form data. Deploy the backend and client together.
