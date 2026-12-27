package com.aichallenge.day01;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PromptLabController {

    /** The size limit stops very long text from using up credit. */
    public record Complaint(@NotBlank @Size(max = 1000) String complaint) {}

    private final PromptLab lab;

    public PromptLabController(PromptLab lab) {
        this.lab = lab;
    }

    @PostMapping("/api/day01/compare")
    public List<PromptLab.Result> compare(@Valid @RequestBody Complaint request) {
        return lab.compare(request.complaint());
    }
}
