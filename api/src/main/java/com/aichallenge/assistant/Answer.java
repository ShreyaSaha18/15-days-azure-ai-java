package com.aichallenge.assistant;

import java.util.List;

/** The shape of every answer. The AI must fill in exactly these fields. */
public record Answer(
        String answer,
        Boolean answered,    // false when the AI says it does not know
        List<String> keyPoints,
        Confidence confidence,
        List<String> followUpQuestions) {

    public enum Confidence { LOW, MEDIUM, HIGH }
}
