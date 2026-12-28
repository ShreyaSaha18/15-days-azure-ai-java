package com.aichallenge.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Collections;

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
class AssistantTest {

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
    void returnsTheAnswerInSeparateFields() throws Exception {
        model.reply = """
                {"answer":"A bean is an object that Spring manages.","answered":true,"keyPoints":["Created once by default"," "],
                 "confidence":"HIGH","followUpQuestions":["What is a bean scope?"]}""";

        HttpResponse<String> response = ask("What is a {Spring} bean?");
        assertThat(response.statusCode()).isEqualTo(200);

        JsonNode answer = JsonMapper.builder().build().readTree(response.body());
        assertThat(answer.get("answer").asString()).isEqualTo("A bean is an object that Spring manages.");
        assertThat(answer.get("keyPoints").size()).isEqualTo(1);    // the blank point is dropped
        assertThat(answer.get("confidence").asString()).isEqualTo("HIGH");
        assertThat(answer.get("followUpQuestions").get(0).asString()).isEqualTo("What is a bean scope?");
        assertThat(model.requests).singleElement().asString().contains("What is a {Spring} bean?", "followUpQuestions");
    }

    @Test
    void confidenceIsLowWhenTheAiCouldNotAnswer() throws Exception {
        model.reply = """
                {"answer":"I cannot know the weather right now.","answered":false,"keyPoints":[],
                 "confidence":"HIGH","followUpQuestions":[]}""";
        assertThat(ask("What is the weather right now?").body()).contains("\"confidence\":\"LOW\"");
    }

    @Test
    void earlierTurnsAreSentInOrderBeforeTheNewQuestion() throws Exception {
        model.reply = """
                {"answer":"James Gosling.","answered":true,"keyPoints":[],"confidence":"HIGH","followUpQuestions":[]}""";
        assertThat(send("""
                {"question":"Who created it?","history":[{"question":"What is Java?","answer":"A programming language."}]}""")
                .statusCode()).isEqualTo(200);

        JsonNode messages = JsonMapper.builder().build().readTree(model.requests.get(0)).get("messages");
        assertThat(messages.size()).isEqualTo(4);
        assertThat(messages.get(1).toString()).contains("\"user\"", "What is Java?");
        assertThat(messages.get(2).toString()).contains("\"assistant\"", "A programming language.");
        assertThat(messages.get(3).toString()).contains("\"user\"", "Who created it?");
    }

    @Test
    void tooMuchOrBrokenHistoryNeverReachesTheModel() throws Exception {
        String turn = "{\"question\":\"q\",\"answer\":\"a\"}";
        for (String history : new String[] {String.join(",", Collections.nCopies(7, turn)), "null", "{\"question\":\"q\"}",
                "{\"question\":\"q\",\"answer\":\"" + "a".repeat(2001) + "\"}"})
            assertThat(send("{\"question\":\"Hi\",\"history\":[" + history + "]}").statusCode()).isEqualTo(400);
        assertThat(model.requests).isEmpty();
    }

    @Test
    void unusableAnswersAreTriedTwiceThenRefused() throws Exception {
        for (String unusable : new String[] {"Just some plain text", "{\"answer\":\"Yes\",\"answered\":true}"}) {
            model.requests.clear();
            model.reply = unusable;
            assertThat(ask("What is Java?").statusCode()).isEqualTo(502);
            assertThat(model.requests).hasSize(2);
        }
    }

    @Test
    void emptyAndVeryLongQuestionsNeverReachTheModel() throws Exception {
        assertThat(ask("  ").statusCode()).isEqualTo(400);
        assertThat(ask("a".repeat(501)).statusCode()).isEqualTo(400);
        assertThat(model.requests).isEmpty();
    }

    private HttpResponse<String> ask(String question) throws Exception {
        return send("{\"question\":\"" + question + "\"}");
    }

    private HttpResponse<String> send(String json) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/assistant/ask"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)).build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }
}
