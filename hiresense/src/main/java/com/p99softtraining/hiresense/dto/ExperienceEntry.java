package com.p99softtraining.hiresense.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ExperienceEntry {
    private String company;
    private String jobRole;
    private Double years;
    private String description;
}
