package com.aichallenge.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Arrays;
import java.util.List;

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
class LiveAssistantTest {

    private static final FakeModel model = new FakeModel();
    private static final JsonMapper json = JsonMapper.builder().build();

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
    void sendsTextInPiecesThenTheDetails() throws Exception {
        String text = "**Java** is a language.\n\n- See arr[[0]]\n- Fast\n";
        model.reply = text + "[[DETAILS]]\n{\"answered\":true,\"confidence\":\"HIGH\",\"followUpQuestions\":[\"Who made it?\",\" \"]}";

        String body = send("{\"question\":\"What is Java?\"}").body();

        assertThat(data(body, "text")).hasSizeGreaterThan(5);
        assertThat(text(body)).isEqualTo(text);    // spaces and new lines survive, the marker does not show
        JsonNode details = data(body, "details").get(0);
        assertThat(details.get("confidence").asString()).isEqualTo("HIGH");
        assertThat(details.get("followUpQuestions").size()).isEqualTo(1);
    }

    @Test
    void confidenceIsLowWhenTheAiCouldNotAnswer() throws Exception {
        model.reply = "I cannot know that.[[DETAILS]]{\"answered\":false,\"confidence\":\"HIGH\"}";
        assertThat(data(send("{\"question\":\"Weather now?\"}").body(), "details").get(0).get("confidence").asString())
                .isEqualTo("LOW");
    }

    @Test
    void theAnswerIsKeptWhenTheDetailsAreMissingOrBroken() throws Exception {
        for (String ending : new String[] {"", "[[DETAILS]]", "[[DETAILS]]{\"answered\":maybe}"}) {
            model.reply = "Paris [" + ending;
            String body = send("{\"question\":\"Capital of France?\"}").body();
            assertThat(text(body)).isEqualTo("Paris [");
            assertThat(data(body, "details").get(0).get("confidence").isNull()).isTrue();
        }
    }

    @Test
    void anEmptyReplyIsReportedAsFailed() throws Exception {
        model.reply = "";
        String body = send("{\"question\":\"Hi\"}").body();
        assertThat(data(body, "failed")).hasSize(1);
        assertThat(data(body, "details")).isEmpty();
    }

    @Test
    void earlierTurnsAreSentBeforeTheNewQuestion() throws Exception {
        model.reply = "James Gosling.";
        send("{\"question\":\"Who created it?\",\"history\":[{\"question\":\"What is Java?\",\"answer\":\"A language.\"}]}");
        JsonNode messages = json.readTree(model.requests.get(0)).get("messages");
        assertThat(messages.get(1).toString()).contains("\"user\"", "What is Java?");
        assertThat(messages.get(2).toString()).contains("\"assistant\"", "A language.");
        assertThat(messages.get(3).toString()).contains("\"user\"", "Who created it?");
    }

    @Test
    void badQuestionsNeverReachTheModel() throws Exception {
        assertThat(send("{\"question\":\" \"}").statusCode()).isEqualTo(400);
        assertThat(send("{\"question\":\"" + "a".repeat(501) + "\"}").statusCode()).isEqualTo(400);
        assertThat(model.requests).isEmpty();
    }

    private static String text(String body) {
        return String.join("", data(body, "text").stream().map(d -> d.get("text").asString()).toList());
    }

    private static List<JsonNode> data(String body, String event) {
        return Arrays.stream(body.split("\n\n")).filter(e -> e.startsWith("event:" + event + "\n"))
                .map(e -> json.readTree(e.substring(e.indexOf("data:") + 5))).toList();
    }

    private HttpResponse<String> send(String body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/assistant/stream"))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }
}
