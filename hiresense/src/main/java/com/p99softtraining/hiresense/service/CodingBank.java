package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.SaveAssessmentRequest.*;
import java.util.*;

final class CodingBank {
    private static CodingChallenge problem(String method,String signature,String title,String prompt,String guide,String... examples) {
        var p = new CodingChallenge();
        p.setId(method);
        p.setTitle(title);
        p.setMethodName(method);
        p.setSignature(signature);
        p.setPrompt(prompt);
        p.setApproachGuide(guide);
        List<TestCase> cases = new ArrayList<>();
        for (int i=0;i<examples.length;i+=2) cases.add(new TestCase(examples[i],examples[i+1],i>=4));
        p.setTestCases(cases);
        return p;
    }

    static List<CodingChallenge> sample(int count,String lang) {
        var pool = new ArrayList<>(List.of(
            problem("longestRun","ARRAY","Longest rising streak",
                "Return the length of the longest contiguous strictly increasing run. There are 1 to 100000 readings. Equal readings break a run.",
                "One scan tracking current and best lengths takes O(n) time and O(1) extra space.",
                "1 2 3 1 5","3","4 4 4","1","0","1","-4 -3 -2 -1","4","9 7 5 1","1","2 2 3 4 5","4"),
            problem("countPairs","TARGET","Matching pairs",
                "Count index pairs i < j whose values sum to target. Repeated values at different indices count separately. Up to 10000 numbers, all values and target between -100000 and 100000.",
                "A frequency map counts earlier complements in O(n) expected time. Sorting and two pointers use less auxiliary memory with in-place sorting.",
                "2 7 11 15\n9","1","3 3 3\n6","3","1\n2","0","-2 0 2 0\n0","2","1 2 3 4 5\n6","2","0 0 0 0\n0","6"),
            problem("firstUnique","TEXT","First unique character",
                "Return the zero-based position of the first character appearing once, or -1 if none. Text contains up to 100000 lowercase English letters and may be empty.",
                "Count frequencies then scan in original order. O(n) time and constant space for a fixed alphabet.",
                "swiss","1","aabb","-1","","-1","z","0","abacbd","3","aabbc","4"),
            problem("maxGain","ARRAY","Best single sale",
                "Each number is a daily price from 0 to 1000000. Return the largest gain from buying once and selling on a later day, or 0 if no profit is possible. Up to 100000 days.",
                "Maintain the smallest earlier price and best gain in one pass, O(n) time and O(1) space.",
                "7 1 5 3 6 4","5","7 6 4 3 1","0","4","0","0 0 0","0","3 8 1 2","5","9 1 9 2 10","9"),
            problem("countOnes","NUMBER","Active flags",
                "Return how many bits are set to one in a nonnegative integer up to 2147483647.",
                "Built-in population count, shifting or clearing the lowest set bit all work. Consider fixed integer width.",
                "13","3","8","1","0","0","1","1","255","8","2147483647","31"),
            problem("longestDistinct","TEXT","Unique window",
                "Return the length of the longest substring with no repeated characters. Up to 100000 printable ASCII characters, including spaces.",
                "Use a sliding window and last-seen positions for O(n) time. Do not move the left boundary backwards.",
                "abba","2","abcabcbb","3","","0","x","1","pwwkew","3","a b c","3")
        ));
        Collections.shuffle(pool);
        var selected = pool.subList(0,count);
        selected.forEach(p -> p.setDefaultLanguage(lang));
        return selected;
    }
}
