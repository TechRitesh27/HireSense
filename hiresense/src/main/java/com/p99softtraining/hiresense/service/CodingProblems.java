package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.CodingChallenge;
import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.TestCase;
import java.util.*;

public final class CodingProblems {
    private CodingProblems() {}
    private static final Set<String> RESERVED = Set.of(("abstract and as assert async await auto boolean break byte case " +
            "catch char class const continue def default del do double elif else enum except export extends extern false final finally " +
            "float for from function global goto if implements import in instanceof int interface is lambda let long main native new " +
            "nonlocal not null of or package pass private protected public raise return short signed static strictfp struct super " +
            "switch synchronized this throw throws transient true try union unsigned var void volatile while with yield input print " +
            "int32_t lines console require sys cin cout string vector std namespace template operator using").split(" "));
    static final List<String> LANGUAGES = List.of("java","python","javascript","cpp");

    public record Template(String header, String body, String footer) {}
    public record PublicProblem(String id, String title, String prompt, String defaultLanguage,
                                String starterCode, Map<String,Template> templates, String inputFormat,
                                List<TestCase> examples, int hiddenCount) {}
    public record Answer(CodingChallenge problem, String language, String body) {}

    public static String language(String lang) {
        if (lang == null || lang.isBlank()) return "java";
        if (!LANGUAGES.contains(lang)) throw new IllegalArgumentException("Choose a supported language.");
        return lang;
    }

    public static void validate(List<CodingChallenge> problems) {
        if (problems.size() > 5) throw new IllegalArgumentException("Use up to five coding questions.");
        Set<String> ids = new HashSet<>();
        for (var p : problems) {
            if (p == null || p.getId() == null || !p.getId().matches("[a-zA-Z0-9_-]{1,80}") || !ids.add(p.getId())
                    || p.getPrompt() == null || p.getPrompt().isBlank() || p.getTitle() == null || p.getTitle().isBlank())
                throw new IllegalArgumentException("Give each coding question a distinct ID, title and description.");
            language(p.getDefaultLanguage());
            if (structured(p) && (p.getMethodName() == null || !p.getMethodName().matches("[a-z][A-Za-z0-9_]{1,49}")
                    || RESERVED.contains(p.getMethodName()) || !Set.of("ARRAY","TARGET","TEXT","NUMBER").contains(p.getSignature())))
                throw new IllegalArgumentException("Check the function name and parameter type.");
            List<TestCase> tests = cases(p);
            if (!structured(p) && tests.isEmpty()) continue; // Older free-form programs remain reviewable.
            if (tests.size() > 12) throw new IllegalArgumentException("Use up to 12 tests per question.");
            Set<String> inputs = new HashSet<>();
            int open = 0;
            for (var t : tests) {
                if (t == null || t.input() == null || t.expected() == null || t.expected().isBlank()
                        || t.input().length() > 2048 || t.expected().length() > 1024 || !inputs.add(t.input().strip()))
                    throw new IllegalArgumentException("Use distinct test inputs and fill in every expected result.");
                if (structured(p)) {
                    validateInput(p.getSignature(),t.input());
                    integer(t.expected().strip());
                }
                if (!t.hidden()) open++;
            }
            if (open < 1 || open == tests.size() || open > 4)
                throw new IllegalArgumentException("Include 1 to 4 examples and at least one hidden test per question.");
        }
    }

    private static void integer(String s) {
        try {
            if (!Integer.toString(Integer.parseInt(s)).equals(s)) throw new NumberFormatException();
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Use a whole number between -2147483648 and 2147483647.");
        }
    }

    static void validateInput(String type, String value) {
        if ("TEXT".equals(type)) {
            if (!value.matches("[ -~]*")) throw new IllegalArgumentException("Enter one line of plain English text.");
            return;
        }
        String[] lines = value.replace("\r","").split("\n",-1);
        if (lines.length != ("TARGET".equals(type) ? 2 : 1))
            throw new IllegalArgumentException("Check the input format. Put the target on its own line.");
        if ("NUMBER".equals(type)) integer(lines[0]);
        else for (var n : lines[0].trim().split("\\s+")) integer(n);
        if (lines.length > 1) integer(lines[1]);
    }

    static boolean structured(CodingChallenge p) {
        return p.getSignature() != null && !p.getSignature().isBlank() && !"PROGRAM".equals(p.getSignature());
    }

    static List<TestCase> cases(CodingChallenge p) {
        return p.getTestCases() == null ? List.of() : p.getTestCases();
    }

    public static PublicProblem visible(CodingChallenge p) {
        var open = cases(p).stream().filter(t -> !t.hidden()).toList();
        var templates = new LinkedHashMap<String,Template>();
        if (structured(p)) LANGUAGES.forEach(lang -> templates.put(lang,template(p,lang)));
        String format = structured(p) ? switch (p.getSignature()) {
            case "NUMBER" -> "One integer";
            case "TEXT" -> "One line of text";
            case "TARGET" -> "Space-separated integers on line one and the target on line two";
            default -> "Space-separated integers on one line";
        } : "Standard input";
        return new PublicProblem(p.getId(),p.getTitle(),p.getPrompt(),p.getDefaultLanguage(),
                structured(p) ? null : p.getStarterCode(),templates,format,open,cases(p).size()-open.size());
    }

    static Template template(CodingChallenge p, String lang) {
        String arg = switch (p.getSignature()) {
            case "TEXT" -> "text";
            case "NUMBER" -> "number";
            case "TARGET" -> "numbers, target";
            default -> "numbers";
        };
        String name = p.getMethodName();
        String hint = "Write your solution here and return an integer.";
        return switch (lang) {
            case "python" -> new Template("def " + name + "(" + arg + ") -> int:", "# " + hint + "\npass", "");
            case "javascript" -> new Template("function " + name + "(" + arg + ") {", "// " + hint,"}");
            case "cpp" -> new Template("int " + name + "(" + switch (p.getSignature()) {
                case "TEXT" -> "string text";
                case "NUMBER" -> "int number";
                case "TARGET" -> "vector<int> numbers, int target";
                default -> "vector<int> numbers";
            } + ") {","// " + hint,"}");
            default -> new Template("static int " + name + "(" + switch (p.getSignature()) {
                case "TEXT" -> "String text";
                case "NUMBER" -> "int number";
                case "TARGET" -> "int[] numbers, int target";
                default -> "int[] numbers";
            } + ") {","// " + hint,"}");
        };
    }

    public static String source(Answer a) {
        var p = a.problem();
        if (!structured(p)) return a.body();
        var t = template(p,a.language());
        String fn = t.header() + "\n" + a.body().indent(4) + t.footer() + "\n";
        String name = p.getMethodName();
        boolean target = "TARGET".equals(p.getSignature());
        return switch (a.language()) {
            case "python" -> "import sys, math, collections, itertools, functools, heapq, bisect\n" + fn +
                    "print(" + name + "(" + switch (p.getSignature()) {
                        case "TEXT" -> "sys.stdin.readline().rstrip('\\r\\n')";
                        case "NUMBER" -> "int(input())";
                        default -> "list(map(int,input().split()))" + (target ? ",int(input())" : "");
                    } + "))\n";
            case "javascript" -> fn + "const lines = require('fs').readFileSync(0,'utf8').split(/\\r?\\n/);\nconsole.log(" + name + "(" +
                    switch (p.getSignature()) {
                        case "TEXT" -> "lines[0]";
                        case "NUMBER" -> "Number(lines[0])";
                        default -> "lines[0].trim().split(/\\s+/).map(Number)" + (target ? ",Number(lines[1])" : "");
                    } + "));\n";
            case "cpp" -> "#include <bits/stdc++.h>\nusing namespace std;\n" + fn +
                    "int main(){string line; getline(cin,line); istringstream in(line);vector<int> v;int x;while(in>>x)v.push_back(x);" +
                    (target ? "int goal;cin>>goal;" : "") + "cout<<" + name + "(" + switch (p.getSignature()) {
                        case "TEXT" -> "line";
                        case "NUMBER" -> "stoi(line)";
                        default -> target ? "v,goal" : "v";
                    } + ");}\n";
            default -> "import java.util.*;\nimport java.util.stream.*;\npublic class Solution {\n" + fn +
                    "public static void main(String[] args){Scanner sc=new Scanner(System.in);String line=sc.hasNextLine()?sc.nextLine():\"\";System.out.println(" +
                    name + "(" + switch (p.getSignature()) {
                        case "TEXT" -> "line";
                        case "NUMBER" -> "Integer.parseInt(line)";
                        default -> "Arrays.stream(line.trim().split(\"\\\\s+\")).mapToInt(Integer::parseInt).toArray()" +
                                (target ? ",sc.nextInt()" : "");
                    } + "));}}\n";
        };
    }
}
