package com.aichallenge.assistant;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

@RestController
public class AssistantController {

    /** The new question, plus the conversation so far. The size limits stop long chats from using up credit. */
    public record Question(
            @NotBlank @Size(max = 500) String question,
            @Size(max = 6) List<@NotNull @Valid Turn> history) {}

    /** One earlier question and the answer it got. */
    public record Turn(@NotBlank @Size(max = 500) String question, @NotBlank @Size(max = 2000) String answer) {}

    private static final Logger log = LoggerFactory.getLogger(AssistantController.class);

    private final Assistant assistant;
    private final LiveAssistant live;

    public AssistantController(Assistant assistant, LiveAssistant live) {
        this.assistant = assistant;
        this.live = live;
    }

    @PostMapping("/api/assistant/ask")
    public ResponseEntity<Answer> ask(@Valid @RequestBody Question request) {
        Answer answer = assistant.ask(request.question(), request.history() == null ? List.of() : request.history());
        return answer == null ? ResponseEntity.status(502).build() : ResponseEntity.ok(answer);
    }

    /** Sends "text" events while the AI writes, then one "details" event. "failed" means it broke part way. */
    @PostMapping(value = "/api/assistant/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<Object>> stream(@Valid @RequestBody Question request) {
        return live.ask(request.question(), request.history() == null ? List.of() : request.history())
                .map(part -> event(part instanceof LiveAssistant.Text ? "text" : "details", part))
                .onErrorResume(e -> {
                    log.warn("The live answer stopped: {}", e.getClass().getSimpleName());
                    return Flux.just(event("failed", Map.of()));
                });
    }

    private static ServerSentEvent<Object> event(String name, Object data) {
        return ServerSentEvent.<Object>builder(data).event(name).build();
    }
}
