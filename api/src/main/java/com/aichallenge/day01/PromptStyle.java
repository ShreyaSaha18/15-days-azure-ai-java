package com.aichallenge.day01;

import java.util.List;

import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;

/** Three ways to ask the AI for the same thing. */
public enum PromptStyle {

    BASIC("Basic", "Reply to this customer.", List.of()),

    WITH_RULES("With rules", Text.RULES, List.of()),

    // Same rules, plus two sample conversations. This is called "few-shot" prompting.
    WITH_EXAMPLES("With examples", Text.RULES, List.of(
            new UserMessage("The mug I ordered arrived broken."),
            new AssistantMessage("I'm sorry your mug arrived broken. Please send us a photo and your order number, "
                    + "and our team will check the options for you."),
            new UserMessage("I was charged twice for one order!"),
            new AssistantMessage("I'm sorry about the double charge. Please send us your order number and the date "
                    + "of both payments, and our team will look into it.")));

    final String label;
    final String instructions;
    final List<Message> examples;

    PromptStyle(String label, String instructions, List<Message> examples) {
        this.label = label;
        this.instructions = instructions;
        this.examples = examples;
    }

    private static class Text {
        static final String RULES = """
                You are a polite support agent for an online store.
                Rules:
                - Apologise once, in plain English.
                - Do not promise a refund, a replacement or a delivery date.
                - Ask for the order number if the customer did not give it.
                - Use at most 80 words.
                - Do not say you will check or do anything yourself. Say our team will help.
                """;
    }
}
