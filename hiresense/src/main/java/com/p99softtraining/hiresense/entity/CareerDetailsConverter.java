package com.p99softtraining.hiresense.entity;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.dto.CareerDetails;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter
public class CareerDetailsConverter implements AttributeConverter<CareerDetails, String> {
    private static final ObjectMapper JSON = new ObjectMapper();

    public String convertToDatabaseColumn(CareerDetails details) {
        if (details == null) return null;
        try {
            return JSON.writeValueAsString(details);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("We could not save the career details.",e);
        }
    }

    public CareerDetails convertToEntityAttribute(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return JSON.readValue(json,CareerDetails.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("We could not read the career details.",e);
        }
    }
}
