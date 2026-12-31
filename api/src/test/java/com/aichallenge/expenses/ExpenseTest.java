package com.aichallenge.expenses;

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

/** Uses a pretend Python app, so Python does not need to be running. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ExpenseTest {

    private static final String LUNCH = """
            {"date":"2026-12-23","item":"Lunch","category":"Food","amount":350}""";
    private static final String SAVED = LUNCH.replace("{", "{\"id\":\"a1\",");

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
        registry.add("expenses.url", () -> "http://127.0.0.1:" + python.getAddress().getPort());
    }

    @BeforeEach
    void reset() {
        received.clear();
        status = 200;
    }

    @Test
    void returnsTheExpenses() throws Exception {
        reply = """
                [{"id":"a1","date":"2026-12-02","item":"Groceries","category":"Food","amount":1200}]""";
        HttpResponse<String> response = send(request("").GET());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(reply);
        assertThat(received).containsExactly("GET /expenses ");
    }

    @Test
    void addsSeveralExpensesAtOnce() throws Exception {
        reply = "[" + SAVED + "," + SAVED + "]";
        String two = several(LUNCH + "," + LUNCH);
        HttpResponse<String> response = change("POST", "", two);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(reply);
        assertThat(received).containsExactly("POST /expenses " + two);
    }

    @Test
    void clearsEveryExpense() throws Exception {
        reply = "[]";
        HttpResponse<String> response = change("DELETE", "", "");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo("[]");
        assertThat(received).containsExactly("DELETE /expenses ");
    }

    @Test
    void changesAndDeletesAnExpense() throws Exception {
        reply = SAVED;
        for (HttpResponse<String> response : List.of(change("PUT", "/a1", LUNCH), change("DELETE", "/a1", ""))) {
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(SAVED);
        }
        assertThat(received).containsExactly("PUT /expenses/a1 " + LUNCH, "DELETE /expenses/a1 ");
    }

    @Test
    void renamesACategoryAndRestoresTheExample() throws Exception {
        reply = "[" + SAVED + "]";
        String names = """
                {"old":"Food","new":"Meals"}""";
        assertThat(change("PUT", "/categories", names).body()).isEqualTo(reply);
        assertThat(change("PUT", "/example", "").body()).isEqualTo(reply);
        assertThat(received).containsExactly("PUT /categories " + names, "PUT /expenses/example ");
    }

    @Test
    void wrongExpensesNeverReachPython() throws Exception {
        for (String[] swap : new String[][] {{"350", "0"}, {"350", "null"}, {"Lunch", " "}, {"Food", ""},
                {"Food", "a".repeat(31)}, {"2026-12-23", "2026-13-45"}}) {
            String wrong = LUNCH.replace(swap[0], swap[1]);
            assertThat(change("POST", "", several(LUNCH + "," + wrong)).statusCode()).as(swap[1]).isEqualTo(400);
            assertThat(change("PUT", "/a1", wrong).statusCode()).as(swap[1]).isEqualTo(400);
        }
        for (String list : List.of("", "null", LUNCH + ("," + LUNCH).repeat(50))) {
            assertThat(change("POST", "", several(list)).statusCode()).isEqualTo(400);
        }
        assertThat(received).isEmpty();
    }

    @Test
    void saysWhenAnExpenseIsMissingOrRefused() throws Exception {
        reply = "{}";
        status = 404;
        assertThat(change("DELETE", "/gone", "").statusCode()).isEqualTo(404);
        status = 422;
        assertThat(change("POST", "", several(LUNCH)).statusCode()).isEqualTo(400);
    }

    @Test
    void passesTheQuestionToTheAgentAndReturnsItsSteps() throws Exception {
        reply = """
                {"answer":"You spent 3800.","steps":[\
                {"tool":"add_up_expenses","arguments":"{\\"category\\":\\"Food\\"}","result":{"category":"Food","total":3800,"count":5}},\
                {"tool":"add_up_expenses","arguments":"{}","result":{"error":"Wrong inputs"}}]}""";
        HttpResponse<String> response = ask("How much on food?");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(reply);
        assertThat(received).containsExactly("POST /ask {\"question\":\"How much on food?\"}");
    }

    @Test
    void aProblemInPythonIsReportedAs502() throws Exception {
        status = 500;
        reply = "{}";
        assertThat(ask("How much on food?").statusCode()).isEqualTo(502);
        assertThat(send(request("").GET()).statusCode()).isEqualTo(502);
    }

    @Test
    void emptyAndVeryLongQuestionsNeverReachPython() throws Exception {
        assertThat(ask(" ").statusCode()).isEqualTo(400);
        assertThat(ask("a".repeat(301)).statusCode()).isEqualTo(400);
        assertThat(received).isEmpty();
    }

    private HttpResponse<String> ask(String question) throws Exception {
        return send(request("/ask").header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"question\":\"" + question + "\"}")));
    }

    private static String several(String expenses) {
        return "{\"expenses\":[" + expenses + "]}";
    }

    private HttpResponse<String> change(String method, String path, String body) throws Exception {
        return send(request(path).header("Content-Type", "application/json")
                .method(method, HttpRequest.BodyPublishers.ofString(body)));
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/expenses" + path));
    }

    private static HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return HttpClient.newHttpClient().send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
