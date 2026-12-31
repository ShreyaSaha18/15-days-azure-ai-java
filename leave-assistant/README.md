# Leave Assistant

An AI agent that answers questions about your own leave and the company's leave policy. It chooses where to look, remembers the conversation, and shows every step.

The agent loop and the memory are written by hand in plain Python, without an agent framework, to learn how each part works.

```text
You: Can I take 5 days off next week?
AI:  No, the policy requires at least 10 working days' notice. You have 16 annual leave days left.

You: Make it 4 days, from 15 February.
     1. get_leave_balance {"kind": "Annual leave"}                    ->  16 left
     2. search_policy {"query": "Asking for leave"}                   ->  10 working days before
     3. check_notice {"start": "2027-02-15", "days_needed": 10}       ->  enough
AI:  Yes, you can take 4 days off from 15 February.
```

## The three tools

| Tool | What it knows |
|---|---|
| `get_leave_balance` | This employee's own days |
| `search_policy` | The rules for everyone. This is RAG as a tool: the AI decides when to search, and the search comes from [Ask My Policy](../ask-my-policy/README.md) |
| `check_notice` | Whether a date gives enough notice. Python counts and compares, because the AI often got it wrong |

All three only read. The agent has no tool to send, change or cancel leave.

## Memory

The AI remembers nothing between questions. So the page sends up to 6 earlier questions and answers again with each new one, and the agent puts them before the new question. Facts are still looked up again each time.

Questions blocked by Azure's safety filter are left out, because sending one again would block the next question too.

| File | What it does |
|---|---|
| [`step1_balance.py`](step1_balance.py) | The balance tool and the notice tool. Normal Python, no AI |
| [`step2_policy.py`](step2_policy.py) | The policy search tool |
| [`step3_agent.py`](step3_agent.py) | The agent: tool descriptions, memory, and a loop of at most 5 turns |
| [`step4_test.py`](step4_test.py) | Asks 23 questions and checks the tools it chose as well as the answer. 6 are follow-ups that need memory |
| [`server.py`](server.py) | Lets the Java app use it over HTTP, on this computer only |

```text
React page  ->  Spring Boot  ->  Python (Leave Assistant)  ->  Azure AI models
```

## Results

The final version, in three runs of 23 questions:

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Right tools | 23 | 22 | 23 |
| Right answers | 23 | 21 | 23 |

In one run without memory, the agent chose the right tools for only 3 of the 6 follow-up questions. With memory it was 6 of 6.

### What went wrong, and why

**The search missed the notice rule.** The AI searched for "notice period for annual leave", but the policy's heading is "Asking for leave". The rule came 4th and the tool returns 3 parts, so the agent said yes to leave next week. Listing the policy's headings in the tool description fixed it.

**The AI could not count or compare days.** Given a calendar, it still said 15 March was too soon. When Python did the counting, it said that 9 days meets a rule of 10. Now Python does both.

**The safety filter blocked a normal question.** Azure read "If I take no more leave, how many of my days are lost?" as self-harm. The test uses other words, but a real user could still meet this.

### Limits

- 23 questions is a small test, and the agent was improved using those same questions. Expect a lower score on new ones.
- In one run of three, asked to send a request to the manager, the agent checked the dates but did not say that it cannot send. The page says so instead.
- "How many of my unused days will I lose?" sometimes gets the rule without the number.
- Working days do not include public holidays.
- There is one made-up employee, no login, and the app always believes it is 1 February 2027. Refreshing the page clears the conversation.

## Run it

You need Python 3, plus a chat model and `text-embedding-3-small` deployed in Microsoft Foundry.

1. Copy `../api/.env.example` to `../api/.env` and add your endpoint, deployment name and key. Git ignores `.env`.
2. In this folder, install and ask a question (Windows PowerShell):

   ```powershell
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   .venv\Scripts\python step3_agent.py "Can I take 5 days off next week?"
   ```

   On macOS or Linux, use `.venv/bin/` instead of `.venv\Scripts\`.

3. Score the agent. Add `--no-memory` to see the follow-up questions fail:

   ```powershell
   .venv\Scripts\python step4_test.py
   ```

Both commands call Azure and use a small amount of credit.

### Open the page

After step 2, run `.venv\Scripts\python server.py` (or `run.cmd` on Windows). It listens on http://127.0.0.1:8400. Start the [Java app and the page](../README.md#run-it), then open http://localhost:5190/#leave-assistant.

The employee, the leave and the policy are all made up.
