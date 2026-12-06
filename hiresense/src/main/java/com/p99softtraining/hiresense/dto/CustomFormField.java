package com.p99softtraining.hiresense.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CustomFormField {
    private String key;
    private String label;
    private String type; // TEXT, NUMBER, URL, TEXTAREA
    private boolean required;
}
