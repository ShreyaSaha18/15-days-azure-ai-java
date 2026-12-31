package com.aichallenge.leave;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Passes requests from the Leave Assistant page to the Python app (leave-assistant). */
@RestController
public class LeaveController {

    public record Leave(String start, String end, String kind, int days, String status) {}

    public record Balance(String kind, int yearly, int taken, int approved, int left) {}

    /** today is the made-up day that the example data belongs to. */
    public record LeaveData(String today, List<Balance> balances, List<Leave> leave) {}

    /** An earlier question with its answer. */
    public record Turn(@NotBlank @Size(max = 300) String question, @NotBlank @Size(max = 4000) String answer) {}

    /** history is the memory: the page sends the earlier turns again, oldest first. */
    public record Question(@NotBlank @Size(max = 300) String question,
            @Size(max = 6) List<@NotNull @Valid Turn> history) {
        public Question {
            if (history == null) history = List.of();
        }
    }

    /** One tool the agent used. arguments is the AI's request as text, and result depends on the tool. */
    public record Step(String tool, String arguments, Map<String, Object> result) {}

    public record AgentAnswer(String answer, List<Step> steps) {}

    private static final Logger log = LoggerFactory.getLogger(LeaveController.class);

    private final RestClient python;

    public LeaveController(@Value("${leave.url}") String url) {
        SimpleClientHttpRequestFactory http = new SimpleClientHttpRequestFactory();
        http.setConnectTimeout(Duration.ofSeconds(3));
        http.setReadTimeout(Duration.ofSeconds(60));    // the agent may call the AI up to 5 times
        this.python = RestClient.builder().baseUrl(url).requestFactory(http).build();
    }

    @GetMapping("/api/leave")
    public ResponseEntity<LeaveData> leave() {
        return answer(() -> python.get().uri("/leave").retrieve().body(LeaveData.class));
    }

    @PostMapping("/api/leave/ask")
    public ResponseEntity<AgentAnswer> ask(@Valid @RequestBody Question request) {
        return answer(() -> python.post().uri("/ask").contentType(MediaType.APPLICATION_JSON).body(request)
                .retrieve().body(AgentAnswer.class));
    }

    private static <T> ResponseEntity<T> answer(Supplier<T> call) {
        try {
            T body = call.get();
            if (body != null) return ResponseEntity.ok(body);
            log.warn("Leave Assistant sent an empty reply");
        } catch (RestClientException e) {
            log.warn("Leave Assistant could not answer: {}", e.getClass().getSimpleName());
        }
        return ResponseEntity.status(502).build();
    }
}
