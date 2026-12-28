package com.aichallenge.assistant;

import java.util.ArrayList;
import java.util.List;

import com.aichallenge.assistant.Answer.Confidence;
import com.aichallenge.assistant.AssistantController.Turn;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Sends the answer piece by piece while the AI is still writing it. */
@Service
public class LiveAssistant {

    /** What we send to the page: many pieces of text, then the details once at the end. */
    public sealed interface Part {}
    public record Text(String text) implements Part {}
    /** answered and confidence are null if the AI left them out. */
    public record Details(Boolean answered, Confidence confidence, List<String> followUpQuestions) implements Part {}

    private static final String INSTRUCTIONS = """
            You answer questions in simple English that a beginner understands.

            Write the answer in Markdown. Start with a direct answer in 1 to 3 short sentences.
            Then add only what helps: short lists, a table for comparisons, or a code block with its language.
            Stay under 350 words. Do not use images or HTML.
            Use the earlier conversation to understand words like "it", "that" or "the second one".
            If you do not know, say so. You have no live data such as news, prices or weather. Never make up facts.
            """;

    // Sent last, because the earlier answers in the conversation do not show this ending.
    private static final String ENDING = """
            After the answer, always finish with this marker on its own line, followed by one line of JSON:
            %s
            {"answered": true, "confidence": "HIGH", "followUpQuestions": ["...", "..."]}

            - answered: true if you gave the information the user asked for. false if you said you cannot know it.
            - confidence: HIGH for well-known, stable facts. MEDIUM if part of it may be wrong or out of date.
              LOW if you are guessing.
            - followUpQuestions: 2 or 3 short questions the user could ask you next.
            Never mention the marker or the JSON.
            """.formatted(ReplySplitter.MARKER);

    private final ChatClient chat;
    private final JsonMapper json;

    public LiveAssistant(ChatClient.Builder builder, JsonMapper json) {
        this.chat = builder.build();
        this.json = json;
    }

    public Flux<Part> ask(String question, List<Turn> history) {
        List<Message> messages = new ArrayList<>();
        messages.add(new SystemMessage(INSTRUCTIONS));
        for (Turn turn : history) {
            messages.add(new UserMessage(turn.question()));
            messages.add(new AssistantMessage(turn.answer()));
        }
        messages.add(new UserMessage(question));
        messages.add(new SystemMessage(ENDING));

        return Flux.defer(() -> {
            ReplySplitter splitter = new ReplySplitter();
            Flux<Part> text = chat.prompt().messages(messages).stream().content()
                    .map(splitter::add)
                    .concatWith(Flux.defer(() -> Flux.just(splitter.rest())))
                    .filter(piece -> !piece.isEmpty())
                    .map(Text::new);
            return text.concatWith(Flux.defer(() -> splitter.hasText()
                    ? Flux.just(details(splitter.details()))
                    : Flux.error(new IllegalStateException("The AI sent no answer"))));
        });
    }

    /** The user already has the answer by now, so broken details are left out instead of failing. */
    private Details details(String reply) {
        Details unknown = new Details(null, null, List.of());
        int start = reply.indexOf('{');
        int end = reply.lastIndexOf('}');
        if (start < 0 || end < start) return unknown;
        try {
            Details d = json.readValue(reply.substring(start, end + 1), Details.class);
            // The same rule as Assistant: an AI that could not answer is never "sure".
            Confidence confidence = Boolean.FALSE.equals(d.answered()) ? Confidence.LOW : d.confidence();
            List<String> next = d.followUpQuestions() == null ? List.of()
                    : d.followUpQuestions().stream().filter(q -> q != null && !q.isBlank()).distinct().limit(3).toList();
            return new Details(d.answered(), confidence, next);
        } catch (JacksonException e) {
            return unknown;
        }
    }
}
