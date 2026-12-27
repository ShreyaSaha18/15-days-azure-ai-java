package com.aichallenge.day01;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.stereotype.Service;

/** Sends one complaint to the same AI model with each prompt style. */
@Service
public class PromptLab {

    public record Result(String style, String reply, long millis, int inputTokens, int outputTokens) {}

    private final ChatClient chat;

    public PromptLab(ChatClient.Builder builder) {
        this.chat = builder.build();
    }

    public List<Result> compare(String complaint) {
        return Arrays.stream(PromptStyle.values()).map(style -> ask(style, complaint)).toList();
    }

    private Result ask(PromptStyle style, String complaint) {
        // The order matters: instructions first, then examples, then the real complaint.
        List<Message> messages = new ArrayList<>();
        messages.add(new SystemMessage(style.instructions));
        messages.addAll(style.examples);
        messages.add(new UserMessage(complaint));

        long start = System.nanoTime();
        ChatResponse response = chat.prompt().messages(messages).call().chatResponse();
        long millis = (System.nanoTime() - start) / 1_000_000;

        var usage = response.getMetadata().getUsage();
        return new Result(style.label, response.getResult().getOutput().getText(), millis,
                usage.getPromptTokens(), usage.getCompletionTokens());
    }
}
