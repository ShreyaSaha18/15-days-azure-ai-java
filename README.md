# 15 Days of Azure AI with Java

Fifteen small AI projects built with Spring Boot, React, Python and Azure AI, going from simple prompts to AI agents.

| Day | Project | What it shows | Status |
|---|---|---|---|
| 1 | [Prompt Lab](#day-1-prompt-lab) | Prompt engineering, tokens | Done |
| Extra | [Ask AI](#extra-ask-ai) | Streaming, conversation memory, structured answers | Done |
| Extra | [Ask My Policy](ask-my-policy/README.md) | RAG in Python: embeddings, chunking, search, sources, evaluation | Done |
| Extra | [Expense Helper](expense-helper/README.md) | AI agent in Python: tool calling, agent loop, guardrails, agent evaluation, with a dashboard | Done |
| Extra | [Leave Assistant](leave-assistant/README.md) | AI agent in Python with memory, and RAG as a tool | Done |
| 2 | Job Post Analyzer | Structured output | Next |

## Day 1: Prompt Lab

Sends one customer complaint to the same AI model with three different prompts, then compares the replies, tokens and time.

![Prompt Lab showing three replies side by side](docs/images/day01-prompt-lab.png)

### What I found

The first version of the rules let the AI say "I'll check the status for you", but this app can't check anything. I added one rule:

> Do not say you will check or do anything yourself. Say our team will help.

| Prompt | Tokens sent before | Tokens sent after | Reply after the change |
|---|---|---|---|
| Basic (no rules) | 29 | 29 | Still says "I'll look into it right away" |
| With rules | 83 | 101 | "Our team will assist you" |
| With examples | 169 | 187 | "Our team will assist you" |

The new rule stopped the false promise and added 18 tokens to each request that uses it.

This is one complaint run a few times on `gpt-4.1-mini`, not a full evaluation. AI replies change from run to run.

### How it works

```text
React page  ->  Spring Boot  ->  Azure AI model
```

- React sends the complaint to `POST /api/day01/compare`.
- [`PromptStyle.java`](api/src/main/java/com/aichallenge/day01/PromptStyle.java) holds the three prompts.
- [`PromptLab.java`](api/src/main/java/com/aichallenge/day01/PromptLab.java) calls the model once per prompt and records tokens and time.
- The API key stays on the server. The browser never sees it.
- Empty complaints and those over 1,000 characters are refused before they reach the model.

## Extra: Ask AI

A chat app that remembers the conversation, so after "What is Java?" you can ask "Who created it?". Answers appear while the AI is still writing them.

- Sidebar with saved chats, a welcome screen with suggested questions, and a layout that fits phones.
- Answers are shown as Markdown, with tables and code blocks. You can copy, stop or retry an answer.
- Each answer ends with how sure the AI is and questions to ask next.
- Chats are saved in the browser only. There is no live data such as news or prices.

### Two endpoints

| Endpoint | Returns | Used by |
|---|---|---|
| `POST /api/assistant/stream` | Text in small pieces, then one `details` event | The chat page |
| `POST /api/assistant/ask` | The whole answer at once, in separate JSON fields | Tests and other programs |

Both take the question and up to 6 earlier turns, because the AI itself remembers nothing between calls.

- [`LiveAssistant.java`](api/src/main/java/com/aichallenge/assistant/LiveAssistant.java) streams the answer. The AI writes the text first, then a marker, then its confidence and next questions as JSON.
- [`ReplySplitter.java`](api/src/main/java/com/aichallenge/assistant/ReplySplitter.java) finds that marker, even when it arrives cut in half, so the user never sees it.
- [`Assistant.java`](api/src/main/java/com/aichallenge/assistant/Assistant.java) returns the structured answer and asks once more if a required field is missing.

**What I found:** asked for the weather right now, the AI said it could not know, but marked its confidence HIGH. Rewriting the instruction did not help. So the AI now also fills in `answered`, and Java sets the confidence to LOW when that is false.

## Extra: Ask My Policy

Answers questions from a leave policy, shows the source, and says so when the policy has no answer. The RAG steps are written by hand in Python. A 15-question test went from 13 to 15 correct after fixing one search problem and one made-up answer.

On the Ask AI page, choose **Leave policy** to use it in the browser:

```text
React page  ->  Spring Boot  ->  Python (Ask My Policy)  ->  Azure AI models
```

[See how it works, the results and the limits](ask-my-policy/README.md)

## Extra: Expense Helper

An expense dashboard with an AI agent. The AI chooses which tools to use, Python runs them, and the page shows every step. The agent can read the expenses but has no tool to change them. The agent loop is written by hand in Python.

A 26-question test checks the tools it chose as well as its answers. It caught the agent making up an answer when it had no tool for the question.

[See how it works, the results and the limits](expense-helper/README.md)

## Extra: Leave Assistant

An AI agent that answers questions about your own leave and the leave policy. It decides when to search the policy, and remembers the conversation, so "make it 4 days" works. Python does the date checks, because the AI said that 9 days meets a rule of 10.

A 23-question test checks the tools it chose as well as its answers, including 6 follow-up questions.

[See how it works, the results and the limits](leave-assistant/README.md)

## Run it

These steps start Prompt Lab and Ask AI. The others each need their own Python app:

- For the **Leave policy** option, also [start Ask My Policy](ask-my-policy/README.md#use-it-from-the-ask-ai-page).
- For the **Expense Helper** page, also [start Expense Helper](expense-helper/README.md#open-the-dashboard).
- For the **Leave Assistant** page, also [start Leave Assistant](leave-assistant/README.md#open-the-page).

You need Java 21, Node.js 20.19 or later, and a chat model deployed in Microsoft Foundry.

1. Copy `api/.env.example` to `api/.env` and add your endpoint, deployment name and key. Git ignores `.env`.
2. Set `JAVA_HOME` to Java 21 and start the API:

   ```bash
   cd api
   ./mvnw spring-boot:run
   ```

3. In a second terminal, start the page and open http://localhost:5190:

   ```bash
   cd web
   npm install
   npm run dev
   ```

### Test it

The tests use a pretend model, so they need no key and cost nothing.

```bash
cd api
./mvnw test
```

## Built with

Java 21, Spring Boot 4.2, Spring AI 2.1, React, TypeScript, Python, Microsoft Foundry (`gpt-4.1-mini`, `text-embedding-3-small`)

This is a personal learning project. All complaints, policies and expenses are invented.
