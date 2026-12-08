package com.p99softtraining.hiresense.service;

import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class CodeRunnerService {

    private static final int TIMEOUT_SECONDS = 5;
    private static final int MAX_OUTPUT_CHARS = 8000;
    private static final Pattern JAVA_PUBLIC_CLASS = Pattern.compile("public\\s+class\\s+([A-Za-z_][A-Za-z0-9_]*)");

    public Map<String, Object> run(String language, String code, String stdin) {
        String lang = language == null ? "java" : language.trim().toLowerCase();
        String source = code == null ? "" : code;
        if (source.isBlank()) {
            return Map.of(
                    "success", false,
                    "exitCode", 1,
                    "output", "",
                    "error", "Code editor is empty.",
                    "timedOut", false,
                    "durationMs", 0L
            );
        }

        long startMs = System.currentTimeMillis();
        Path tempDir = null;
        try {
            tempDir = Files.createTempDirectory("hs-run-");
            switch (lang) {
                case "python":
                case "py": {
                    Path file = tempDir.resolve("solution.py");
                    Files.writeString(file, source, StandardCharsets.UTF_8);
                    return exec(tempDir, List.of("python3", file.toString()), stdin, startMs);
                }
                case "javascript":
                case "js": {
                    Path file = tempDir.resolve("solution.js");
                    Files.writeString(file, source, StandardCharsets.UTF_8);
                    return exec(tempDir, List.of("node", file.toString()), stdin, startMs);
                }
                case "cpp":
                case "c++": {
                    Path src = tempDir.resolve("solution.cpp");
                    Path bin = tempDir.resolve("solution");
                    Files.writeString(src, source, StandardCharsets.UTF_8);
                    Map<String, Object> compileRes = exec(
                            tempDir,
                            List.of("g++", "-O2", "-std=c++17", src.toString(), "-o", bin.toString()),
                            null,
                            startMs
                    );
                    if (!Boolean.TRUE.equals(compileRes.get("success"))) {
                        return compileRes;
                    }
                    return exec(tempDir, List.of(bin.toString()), stdin, startMs);
                }
                case "java":
                default: {
                    String className = "Solution";
                    Matcher m = JAVA_PUBLIC_CLASS.matcher(source);
                    if (m.find()) {
                        className = m.group(1);
                    }
                    Path src = tempDir.resolve(className + ".java");
                    Files.writeString(src, source, StandardCharsets.UTF_8);
                    Map<String, Object> compileRes = exec(tempDir, List.of("javac", src.toString()), null, startMs);
                    if (!Boolean.TRUE.equals(compileRes.get("success"))) {
                        return compileRes;
                    }
                    return exec(tempDir, List.of("java", "-Xmx128m", "-cp", tempDir.toString(), className), stdin, startMs);
                }
            }
        } catch (Exception ex) {
            return Map.of(
                    "success", false,
                    "exitCode", 1,
                    "output", "",
                    "error", "Execution error: " + ex.getMessage(),
                    "timedOut", false,
                    "durationMs", System.currentTimeMillis() - startMs
            );
        } finally {
            if (tempDir != null) {
                try (var stream = Files.walk(tempDir)) {
                    stream.sorted(Comparator.reverseOrder()).forEach(p -> {
                        try { Files.deleteIfExists(p); } catch (IOException ignored) {}
                    });
                } catch (IOException ignored) {}
            }
        }
    }

    private Map<String, Object> exec(Path workDir, List<String> cmd, String stdin, long overallStart) throws Exception {
        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.directory(workDir.toFile());
        Process proc = pb.start();

        if (stdin != null && !stdin.isEmpty()) {
            try (OutputStream os = proc.getOutputStream()) {
                os.write(stdin.getBytes(StandardCharsets.UTF_8));
                os.flush();
            } catch (IOException ignored) {}
        } else {
            proc.getOutputStream().close();
        }

        boolean finished = proc.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS);
        if (!finished) {
            proc.destroyForcibly();
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", false);
            res.put("exitCode", -1);
            res.put("output", "");
            res.put("error", "Execution timed out after " + TIMEOUT_SECONDS + " seconds.");
            res.put("timedOut", true);
            res.put("durationMs", System.currentTimeMillis() - overallStart);
            return res;
        }

        String stdout = new String(proc.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        String stderr = new String(proc.getErrorStream().readAllBytes(), StandardCharsets.UTF_8);
        int exitCode = proc.exitValue();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", exitCode == 0);
        res.put("exitCode", exitCode);
        res.put("output", truncate(stdout));
        res.put("error", truncate(stderr));
        res.put("timedOut", false);
        res.put("durationMs", System.currentTimeMillis() - overallStart);
        return res;
    }

    private String truncate(String s) {
        if (s == null) return "";
        return s.length() > MAX_OUTPUT_CHARS ? s.substring(0, MAX_OUTPUT_CHARS) + "\n... [output truncated]" : s;
    }
}
