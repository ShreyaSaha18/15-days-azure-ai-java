package com.aichallenge.expenses;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Passes requests from the Expense Helper page to the Python app (expense-helper). */
@RestController
public class ExpenseController {

    public record Expense(String id, String date, String item, String category, int amount) {}

    public record NewExpense(@NotNull LocalDate date, @NotBlank @Size(max = 80) String item,
            @NotBlank @Size(max = 30) String category, @NotNull @Min(1) @Max(10_000_000) Integer amount) {}

    public record NewExpenses(@NotEmpty @Size(max = 50) List<@NotNull @Valid NewExpense> expenses) {}

    public record Rename(@NotBlank String old, @JsonProperty("new") @NotBlank @Size(max = 30) String newName) {}

    public record Question(@NotBlank @Size(max = 300) String question) {}

    /** One tool the agent used. arguments is the AI's request as text, and result depends on the tool. */
    public record Step(String tool, String arguments, Map<String, Object> result) {}

    public record AgentAnswer(String answer, List<Step> steps) {}

    private static final Logger log = LoggerFactory.getLogger(ExpenseController.class);

    private static final ParameterizedTypeReference<List<Expense>> EXPENSES = new ParameterizedTypeReference<>() {};

    private final RestClient python;

    public ExpenseController(@Value("${expenses.url}") String url) {
        SimpleClientHttpRequestFactory http = new SimpleClientHttpRequestFactory();
        http.setConnectTimeout(Duration.ofSeconds(3));
        http.setReadTimeout(Duration.ofSeconds(60));    // the agent may call the AI up to 5 times
        this.python = RestClient.builder().baseUrl(url).requestFactory(http).build();
    }

    @GetMapping("/api/expenses")
    public ResponseEntity<List<Expense>> expenses() {
        return answer(() -> python.get().uri("/expenses").retrieve().body(EXPENSES));
    }

    @PostMapping("/api/expenses")
    public ResponseEntity<List<Expense>> add(@Valid @RequestBody NewExpenses added) {
        return answer(() -> python.post().uri("/expenses").contentType(MediaType.APPLICATION_JSON).body(added)
                .retrieve().body(EXPENSES));
    }

    /** Removes every expense. Python keeps one backup copy. */
    @DeleteMapping("/api/expenses")
    public ResponseEntity<List<Expense>> clear() {
        return answer(() -> python.delete().uri("/expenses").retrieve().body(EXPENSES));
    }

    @PutMapping("/api/expenses/{id}")
    public ResponseEntity<Expense> update(@PathVariable String id, @Valid @RequestBody NewExpense expense) {
        return answer(() -> python.put().uri("/expenses/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .body(expense).retrieve().body(Expense.class));
    }

    @DeleteMapping("/api/expenses/{id}")
    public ResponseEntity<Expense> delete(@PathVariable String id) {
        return answer(() -> python.delete().uri("/expenses/{id}", id).retrieve().body(Expense.class));
    }

    /** Replaces everything with the example expenses. */
    @PutMapping("/api/expenses/example")
    public ResponseEntity<List<Expense>> restoreExample() {
        return answer(() -> python.put().uri("/expenses/example").retrieve().body(EXPENSES));
    }

    @PutMapping("/api/expenses/categories")
    public ResponseEntity<List<Expense>> renameCategory(@Valid @RequestBody Rename names) {
        return answer(() -> python.put().uri("/categories").contentType(MediaType.APPLICATION_JSON).body(names)
                .retrieve().body(EXPENSES));
    }

    @PostMapping("/api/expenses/ask")
    public ResponseEntity<AgentAnswer> ask(@Valid @RequestBody Question request) {
        return answer(() -> python.post().uri("/ask").contentType(MediaType.APPLICATION_JSON).body(request)
                .retrieve().body(AgentAnswer.class));
    }

    private static <T> ResponseEntity<T> answer(Supplier<T> call) {
        try {
            T body = call.get();
            if (body != null) return ResponseEntity.ok(body);
            log.warn("The Python app sent an empty reply");
        } catch (HttpClientErrorException.NotFound e) {
            return ResponseEntity.notFound().build();
        } catch (HttpClientErrorException.UnprocessableContent e) {
            return ResponseEntity.badRequest().build();    // Python refused a value, such as the category "All"
        } catch (RestClientException e) {
            log.warn("The Python app could not answer: {}", e.getClass().getSimpleName());
        }
        return ResponseEntity.status(502).build();
    }
}
