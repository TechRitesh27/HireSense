package com.p99softtraining.hiresense.service;

import org.springframework.stereotype.Service;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

@Service
public class CodeRunnerService {
    private static final Semaphore CAPACITY = new Semaphore(4);
    private static final int MAX_OUTPUT = 8192;
    private record Tool(String image, String file, String command) {}
    private static final Map<String,Tool> TOOLS = Map.of(
            "java", new Tool("maven:3.9.6-eclipse-temurin-21","Solution.java",
                    "javac -J-Xmx128m -proc:none Solution.java && java -Xmx128m -cp . Solution < input"),
            "javascript",new Tool("node:20-alpine","solution.js","node solution.js < input"),
            "python",new Tool("python:3.12-alpine","solution.py","python3 -I solution.py < input"),
            "cpp",new Tool("gcc:14-bookworm","solution.cpp","g++ -std=c++17 -O1 solution.cpp -o solution && ./solution < input"));

    public Map<String,Object> run(String language, String code, String stdin) {
        var tool = TOOLS.get(CodingProblems.language(language));
        if (code == null || code.isBlank()) throw new IllegalArgumentException("Write your solution first.");
        if (code.length() > 40000 || stdin == null || stdin.length() > 4096)
            throw new IllegalArgumentException("Shorten your code or test input and try again.");
        if (!CAPACITY.tryAcquire()) return unavailable();
        long start = System.nanoTime();
        String name = "hs-test-" + UUID.randomUUID();
        Process proc = null;
        try {
            // Only fixed toolchain commands go to the shell. Source and input are data on stdin.
            String script = "read -r src; read -r data; printf '%s' \"$src\" | base64 -d > " + tool.file()
                    + "; printf '%s' \"$data\" | base64 -d > input; " + tool.command();
            proc = new ProcessBuilder("docker","run","--name",name,"--rm","--pull=never","-i",
                    "--network=none","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges",
                    "--pids-limit=64","--memory=384m","--cpus=1","--user=65534:65534",
                    "--tmpfs=/tmp:rw,exec,nosuid,size=32m","--workdir=/tmp","--entrypoint=sh",
                    tool.image(),"-c",script).start();
            Process child = proc;
            var output = read(child,child.getInputStream());
            var diagnostics = read(child,child.getErrorStream());
            // An unreachable engine must not block a caller while the CLI waits for stdin.
            Thread.startVirtualThread(() -> {
                try (var out = child.getOutputStream()) {
                    for (String s : List.of(code,stdin)) {
                        out.write(Base64.getEncoder().encode(s.getBytes(StandardCharsets.UTF_8)));
                        out.write('\n');
                    }
                } catch (IOException ignored) { /* The process may have already exited. */ }
            });
            boolean finished = proc.waitFor(10,TimeUnit.SECONDS);
            long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime()-start);
            if (!finished) return result(false,"","Time limit reached.",true,ms);
            byte[] bytes = output.get(2, TimeUnit.SECONDS);
            byte[] stderr = diagnostics.get(2,TimeUnit.SECONDS);
            if (bytes.length > MAX_OUTPUT || stderr.length > MAX_OUTPUT) return result(false,"","Too much output. Return just the answer.",false,ms);
            int exit = proc.exitValue();
            if (exit >= 125 && exit <= 127) return unavailable();
            String text = new String(bytes,StandardCharsets.UTF_8).stripTrailing();
            String error = new String(stderr,StandardCharsets.UTF_8).stripTrailing();
            return result(exit == 0, exit == 0 ? text : "",exit == 0 ? "" : error.isBlank() ?
                    "Execution stopped. Check memory use and the return value." : error,false,ms);
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            return unavailable();
        } finally {
            if (proc != null && (proc.isAlive() || proc.exitValue() != 0)) {
                proc.destroyForcibly();
                try {
                    new ProcessBuilder("docker","rm","-f",name).redirectOutput(ProcessBuilder.Redirect.DISCARD)
                            .redirectError(ProcessBuilder.Redirect.DISCARD).start().waitFor(3,TimeUnit.SECONDS);
                } catch (IOException ignored) {
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }
            CAPACITY.release();
        }
    }

    private CompletableFuture<byte[]> read(Process child, InputStream stream) {
        return CompletableFuture.supplyAsync(() -> {
            try (stream) {
                byte[] data = stream.readNBytes(MAX_OUTPUT + 1);
                if (data.length > MAX_OUTPUT) child.destroyForcibly();
                return data;
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }, Thread::startVirtualThread);
    }

    private Map<String,Object> unavailable() {
        return Map.of("success",false,"unavailable",true,"output","","error",
                "The code runner is busy or unavailable. Try again later. You can still submit your answer.");
    }
    private Map<String,Object> result(boolean ok, String output,String error,boolean timeout,long duration) {
        return Map.of("success",ok,"output",output,"error",error,"timedOut",timeout,"durationMs",duration);
    }
}
