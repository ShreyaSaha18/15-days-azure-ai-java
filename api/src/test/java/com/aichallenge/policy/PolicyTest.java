package com.aichallenge.policy;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Uses a pretend Python app, so no key, credit or Python is needed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PolicyTest {

    private static final List<String> received = new CopyOnWriteArrayList<>();
    private static volatile int status;
    private static volatile String reply;

    @LocalServerPort int port;

    @DynamicPropertySource
    static void usePretendPython(DynamicPropertyRegistry registry) throws IOException {
        HttpServer python = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        python.createContext("/ask", exchange -> {
            received.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = reply.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        python.start();
        registry.add("policy.url", () -> "http://127.0.0.1:" + python.getAddress().getPort());
    }

    @BeforeEach
    void reset() {
        received.clear();
        status = 200;
        reply = """
                {"answer":"Yes, up to 5 days.","found":true,"sources":["3. Carrying over leave"]}""";
    }

    @Test
    void passesTheQuestionToPythonAndReturnsTheAnswerWithItsSource() throws Exception {
        HttpResponse<String> response = ask("Can I keep unused holidays?");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("Yes, up to 5 days.", "\"found\":true", "3. Carrying over leave");
        assertThat(received).containsExactly("{\"question\":\"Can I keep unused holidays?\"}");
    }

    @Test
    void aProblemInPythonIsReportedAs502() throws Exception {
        status = 502;
        reply = "{\"detail\":\"The AI could not answer\"}";
        assertThat(ask("Can I keep unused holidays?").statusCode()).isEqualTo(502);

        status = 200;
        reply = "{}";
        assertThat(ask("Can I keep unused holidays?").statusCode()).isEqualTo(502);
    }

    @Test
    void emptyAndVeryLongQuestionsNeverReachPython() throws Exception {
        assertThat(ask(" ").statusCode()).isEqualTo(400);
        assertThat(ask("a".repeat(501)).statusCode()).isEqualTo(400);
        assertThat(received).isEmpty();
    }

    private HttpResponse<String> ask(String question) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/policy/ask"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"question\":\"" + question + "\"}"))
                .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }
}
