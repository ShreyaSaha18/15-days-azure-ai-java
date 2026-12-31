package com.aichallenge.leave;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Uses a pretend Python app, so Python does not need to be running. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class LeaveTest {

    private static final String TURN = "{\"question\":\"How many days do I have left?\",\"answer\":\"16 days.\"}";

    private static final List<String> received = new CopyOnWriteArrayList<>();
    private static volatile int status;
    private static volatile String reply;

    @LocalServerPort int port;

    @DynamicPropertySource
    static void usePretendPython(DynamicPropertyRegistry registry) throws IOException {
        HttpServer python = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        python.createContext("/", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            received.add(exchange.getRequestMethod() + " " + exchange.getRequestURI() + " " + body);
            byte[] bytes = reply.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        python.start();
        registry.add("leave.url", () -> "http://127.0.0.1:" + python.getAddress().getPort());
    }

    @BeforeEach
    void reset() {
        received.clear();
        status = 200;
    }

    @Test
    void returnsTheLeave() throws Exception {
        reply = """
                {"today":"2027-02-01","balances":[{"kind":"Annual leave","yearly":24,"taken":3,"approved":5,"left":16}],\
                "leave":[{"start":"2027-01-04","end":"2027-01-06","kind":"Annual leave","days":3,"status":"taken"}]}""";
        HttpResponse<String> response = send(request("").GET());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(reply);
        assertThat(received).containsExactly("GET /leave ");
    }

    @Test
    void passesTheQuestionAndReturnsEachStep() throws Exception {
        reply = """
                {"answer":"You must ask 10 working days before.","steps":[{"tool":"search_policy",\
                "arguments":"{\\"query\\":\\"Asking for leave\\"}","result":{"parts":["2. Asking for leave\\nSend it."]}}]}""";
        HttpResponse<String> response = ask("How early must I ask?");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(reply);
        assertThat(received).containsExactly("POST /ask {\"question\":\"How early must I ask?\",\"history\":[]}");
    }

    @Test
    void passesTheEarlierQuestions() throws Exception {
        reply = "{\"answer\":\"11 days.\",\"steps\":[]}";
        String body = "{\"question\":\"And sick days?\",\"history\":[" + TURN + "]}";
        assertThat(post(body).statusCode()).isEqualTo(200);
        assertThat(received).containsExactly("POST /ask " + body);
    }

    @Test
    void refusesTooMuchHistory() throws Exception {
        String seven = String.join(",", Collections.nCopies(7, TURN));
        assertThat(post("{\"question\":\"And?\",\"history\":[" + seven + "]}").statusCode()).isEqualTo(400);
        assertThat(post("{\"question\":\"And?\",\"history\":[null]}").statusCode()).isEqualTo(400);
        assertThat(received).isEmpty();
    }

    @Test
    void refusesEmptyAndVeryLongQuestions() throws Exception {
        assertThat(ask(" ").statusCode()).isEqualTo(400);
        assertThat(ask("a".repeat(301)).statusCode()).isEqualTo(400);
        assertThat(received).isEmpty();
    }

    @Test
    void saysSoWhenPythonFails() throws Exception {
        status = 502;
        reply = "{\"detail\":\"private details\"}";
        HttpResponse<String> response = ask("How many days do I have left?");
        assertThat(response.statusCode()).isEqualTo(502);
        assertThat(response.body()).doesNotContain("private details");
    }

    private HttpResponse<String> ask(String question) throws Exception {
        return post("{\"question\":\"" + question + "\"}");
    }

    private HttpResponse<String> post(String body) throws Exception {
        return send(request("/ask").header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)));
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/leave" + path));
    }

    private static HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
