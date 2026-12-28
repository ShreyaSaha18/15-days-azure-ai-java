package com.aichallenge;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.springframework.test.context.DynamicPropertyRegistry;
import tools.jackson.databind.json.JsonMapper;

/** A pretend AI model, so tests need no key, no internet and no credit. */
public class FakeModel {

    public static final String REPLY = "Hello from the pretend model";

    /** Every request our app sent, in order. */
    public final List<String> requests = new CopyOnWriteArrayList<>();
    /** What the pretend model answers. A test can change it. */
    public volatile String reply = REPLY;
    private final HttpServer server;

    public FakeModel() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.createContext("/chat/completions", exchange -> {
            String request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            requests.add(request);
            if (JsonMapper.builder().build().readTree(request).path("stream").asBoolean(false)) {
                stream(exchange);
                return;
            }
            byte[] body = """
                    {"id":"1","object":"chat.completion","created":1,"model":"fake",
                     "choices":[{"index":0,"finish_reason":"stop","logprobs":null,
                       "message":{"role":"assistant","refusal":null,"content":%s}}],
                     "usage":{"prompt_tokens":10,"completion_tokens":5,"total_tokens":15}}"""
                    .formatted(JsonMapper.builder().build().writeValueAsString(reply)).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
    }

    /** Sends the reply 3 letters at a time, the way a real model sends small pieces. */
    private void stream(HttpExchange exchange) throws IOException {
        StringBuilder body = new StringBuilder();
        for (int i = 0; i < reply.length(); i += 3)
            body.append(chunk("{\"content\":%s}".formatted(JsonMapper.builder().build()
                    .writeValueAsString(reply.substring(i, Math.min(i + 3, reply.length())))), "null"));
        body.append(chunk("{}", "\"stop\"")).append("data: [DONE]\n\n");
        exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
        exchange.sendResponseHeaders(200, 0);
        exchange.getResponseBody().write(body.toString().getBytes(StandardCharsets.UTF_8));
        exchange.close();
    }

    private static String chunk(String delta, String finish) {
        return """
                data: {"id":"1","object":"chat.completion.chunk","created":1,"model":"fake","choices":[{"index":0,"delta":%s,"finish_reason":%s}]}

                """.formatted(delta, finish);
    }

    /** Points the app at this pretend model instead of Azure. */
    public void register(DynamicPropertyRegistry registry) {
        registry.add("spring.ai.openai.base-url", () -> "http://127.0.0.1:" + server.getAddress().getPort());
        registry.add("spring.ai.openai.api-key", () -> "test");
        registry.add("spring.ai.openai.chat.model", () -> "gpt-4.1-mini");
    }
}
