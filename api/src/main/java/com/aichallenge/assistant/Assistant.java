package com.aichallenge.assistant;

import java.util.ArrayList;
import java.util.List;

import com.aichallenge.assistant.Answer.Confidence;
import com.aichallenge.assistant.AssistantController.Turn;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;

/** Asks the AI a question and gets back an Answer object instead of plain text. */
@Service
public class Assistant {

    private static final Logger log = LoggerFactory.getLogger(Assistant.class);
    private static final int ATTEMPTS = 2;

    private static final String INSTRUCTIONS = """
            You answer questions in simple English that a beginner understands.

            - answer: 1 to 3 short sentences that answer the question directly.
            - answered: true if you gave the information the user asked for. false if you said you cannot know it.
            - keyPoints: 2 to 4 short points that add something the answer does not say.
            - confidence: HIGH for well-known, stable facts. MEDIUM if part of it may be wrong or out of date.
              LOW if you are guessing.
            - followUpQuestions: 2 or 3 short questions the user could ask you next.

            Use the earlier conversation to understand words like "it", "that" or "the second one".
            If you do not know, say so in the answer. Never make up facts.
            """;

    private final ChatClient chat;

    public Assistant(ChatClient.Builder builder) {
        this.chat = builder.build();
    }

    /** Returns null when the AI is unavailable or its answer cannot be used, even after a second try. */
    public Answer ask(String question, List<Turn> history) {
        // The AI remembers nothing between calls, so we send the earlier conversation every time.
        List<Message> messages = new ArrayList<>();
        messages.add(new SystemMessage(INSTRUCTIONS));
        for (Turn turn : history) {
            messages.add(new UserMessage(turn.question()));
            messages.add(new AssistantMessage(turn.answer()));
        }
        messages.add(new UserMessage(question));

        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            try {
                // entity() tells the AI which fields we want, then turns its JSON reply into an Answer.
                Answer answer = chat.prompt()
                        .messages(messages)
                        .call()
                        .entity(Answer.class);
                return check(answer);
            } catch (RuntimeException e) {
                // Only the type: the full error text could contain the user's question.
                log.warn("No usable answer, attempt {} of {}: {}", attempt, ATTEMPTS, e.getClass().getSimpleName());
            }
        }
        return null;
    }

    /** The AI can leave fields out, so never trust its reply without checking it. */
    private static Answer check(Answer a) {
        if (a == null || a.answer() == null || a.answer().isBlank() || a.answered() == null || a.confidence() == null)
            throw new IllegalStateException("The AI left out a required field");
        // The AI is often "highly confident" that it does not know, which would mislead the user.
        Confidence confidence = a.answered() ? a.confidence() : Confidence.LOW;
        return new Answer(a.answer().trim(), a.answered(), withoutBlanks(a.keyPoints()), confidence,
                withoutBlanks(a.followUpQuestions()));
    }

    private static List<String> withoutBlanks(List<String> values) {
        return values == null ? List.of() : values.stream().filter(v -> v != null && !v.isBlank()).toList();
    }
}
