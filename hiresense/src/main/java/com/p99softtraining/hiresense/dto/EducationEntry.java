package com.p99softtraining.hiresense.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class EducationEntry {
    private String collegeName;
    private String degree;
    private String branch;
    private Integer graduationYear;
}
