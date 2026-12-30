package com.aichallenge.policy;

import java.time.Duration;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Passes policy questions to the Python app (ask-my-policy), which searches the document and answers. */
@RestController
public class PolicyController {

    public record Question(@NotBlank @Size(max = 500) String question) {}

    /** found is false when the policy does not say. sources are the policy headings used. */
    public record PolicyAnswer(String answer, boolean found, List<String> sources) {}

    private static final Logger log = LoggerFactory.getLogger(PolicyController.class);

    private final RestClient python;

    public PolicyController(@Value("${policy.url}") String url) {
        SimpleClientHttpRequestFactory http = new SimpleClientHttpRequestFactory();
        http.setConnectTimeout(Duration.ofSeconds(3));
        http.setReadTimeout(Duration.ofSeconds(60));    // one question needs three calls to Azure
        this.python = RestClient.builder().baseUrl(url).requestFactory(http).build();
    }

    @PostMapping("/api/policy/ask")
    public ResponseEntity<PolicyAnswer> ask(@Valid @RequestBody Question request) {
        try {
            PolicyAnswer answer = python.post().uri("/ask")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(PolicyAnswer.class);
            if (answer != null && answer.answer() != null) return ResponseEntity.ok(answer);
            log.warn("The Python app sent no answer");
        } catch (RestClientException e) {
            log.warn("The Python app could not answer: {}", e.getClass().getSimpleName());
        }
        return ResponseEntity.status(502).build();
    }
}
