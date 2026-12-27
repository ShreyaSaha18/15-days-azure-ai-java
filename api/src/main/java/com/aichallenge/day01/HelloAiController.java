package com.aichallenge.day01;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Our first call to an AI model from Java. */
@RestController
public class HelloAiController {

    private final ChatClient chat;

    // Spring AI builds the ChatClient from the settings in application.properties.
    public HelloAiController(ChatClient.Builder builder) {
        this.chat = builder.build();
    }

    @GetMapping("/api/day01/hello")
    public String hello() {
        return chat.prompt()
                .user("Explain dependency injection in two sentences.") // our question
                .call()                                                 // send it to the model
                .content();                                             // take the text of the answer
    }
}
