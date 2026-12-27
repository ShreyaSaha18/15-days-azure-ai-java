package com.aichallenge.day01;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import com.aichallenge.FakeModel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class Day01Test {

    private static final FakeModel model = new FakeModel();

    @LocalServerPort int port;

    @DynamicPropertySource
    static void useFakeModel(DynamicPropertyRegistry registry) {
        model.register(registry);
    }

    @BeforeEach
    void reset() {
        model.requests.clear();
    }

    @Test
    void helloSendsTheQuestionAndReturnsTheAnswer() throws Exception {
        HttpResponse<String> response = send(request("/api/day01/hello").GET());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(FakeModel.REPLY);
        assertThat(model.requests).singleElement().asString().contains("Explain dependency injection", "gpt-4.1-mini");
    }

    @Test
    void compareAsksOnceWithEachPromptStyle() throws Exception {
        HttpResponse<String> response = compare("{\"complaint\":\"My order {A-17} is late!\"}");
        assertThat(response.statusCode()).isEqualTo(200);

        JsonNode results = JsonMapper.builder().build().readTree(response.body());
        assertThat(results.size()).isEqualTo(3);
        assertThat(results.get(0).get("style").asString()).isEqualTo("Basic");
        assertThat(results.get(0).get("reply").asString()).isEqualTo(FakeModel.REPLY);
        assertThat(results.get(0).get("inputTokens").asInt()).isEqualTo(10);
        assertThat(results.get(0).get("outputTokens").asInt()).isEqualTo(5);

        assertThat(model.requests).hasSize(3).allMatch(r -> r.contains("My order {A-17} is late!"));
        assertThat(model.requests.get(0)).contains("Reply to this customer.").doesNotContain("at most 80 words");
        assertThat(model.requests.get(1)).contains("at most 80 words").doesNotContain("arrived broken");
        assertThat(model.requests.get(2)).contains("at most 80 words", "arrived broken");
    }

    @Test
    void emptyAndVeryLongComplaintsNeverReachTheModel() throws Exception {
        assertThat(compare("{\"complaint\":\"  \"}").statusCode()).isEqualTo(400);
        assertThat(compare("{\"complaint\":\"" + "a".repeat(1001) + "\"}").statusCode()).isEqualTo(400);
        assertThat(model.requests).isEmpty();
    }

    private HttpResponse<String> compare(String json) throws Exception {
        return send(request("/api/day01/compare").header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)));
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
    }

    private static HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return HttpClient.newHttpClient().send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
