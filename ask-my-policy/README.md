# Ask My Policy

Ask a question about a leave policy and get an answer that comes from the document, with its source. If the policy does not say, the app admits it.

This is RAG (Retrieval-Augmented Generation) in plain Python. The chunking, search and scoring are written by hand, without a RAG library, to learn how each part works.

```text
You: Can I keep my unused holidays for next year?
AI:  Yes, you can carry over up to 5 unused days of annual leave into the next year...
     Source: 3. Carrying over leave

You: What is the dress code?
AI:  I couldn't find that in the policy.
```

## How it works

```text
Question -> reword it -> find the 3 closest chunks -> gpt-4.1-mini answers -> Python checks -> answer + source
```

| File | What it does |
|---|---|
| [`step1_embeddings.py`](step1_embeddings.py) | Turns text into numbers and compares meanings with cosine similarity |
| [`step2_chunks.py`](step2_chunks.py) | Cuts the policy at its headings, then cuts long sections with a one-sentence overlap |
| [`step3_search.py`](step3_search.py) | Finds the 3 chunks closest to a question |
| [`step4_answer.py`](step4_answer.py) | Answers from those chunks and names the source |
| [`step5_test.py`](step5_test.py) | Asks 15 questions with known answers and scores the app |
| [`step6_rewrite.py`](step6_rewrite.py) | Rewords the question in the policy's own language before searching |
| [`server.py`](server.py) | Lets the Java app ask questions over HTTP, on this computer only |

Two rules are in code, not only in the prompt:

- If the AI does not name a real source, the user sees "I couldn't find that in the policy."
- If the AI reports a detail the policy does not mention, Python adds a warning to check with HR.

## Results

| Version | Right part found | Answers correct |
|---|---|---|
| First version | 11 of 12 | 13 of 15 |
| + query rewriting | 12 of 12 | 14 of 15 |
| + warning for missing details | 12 of 12 | 15 of 15 |

Three questions have no answer in the policy, so the search is scored on the other 12. The final version was run 3 times with the same score.

### What went wrong, and why

**"Will the company pay me for holidays I did not use?"** The search failed. The policy says "annual leave", not "holidays", so the right chunk came 5th and only the top 3 are used. Rewording the question first fixed it.

**"How many days of annual leave do I get after 10 years?"** The answer failed. The AI said 24 days "no matter how long you have worked", which the policy never says. A stricter prompt fixed it in some runs but not others. Asking for the missing detail in its own field, and letting Python add the warning, fixed it in every run.

### Limits

- 15 questions is a small test, and the app was improved using those same questions. Expect a lower score on new ones.
- The test looks for key facts in each answer. It does not judge the wording.
- The app sometimes warns when it does not need to: 2 of the 15 answers.
- It can still add a claim of its own. Asked about parental leave for twins, it said the leave is the same for any number of children, then warned that the policy does not mention twins.
- Each question is answered on its own, so follow-ups like "and for sick leave?" do not work well.
- The policy is one short file, and its numbers are created again each time the app starts. A bigger project would store them in a vector database.

## Run it

You need Python 3 and two models deployed in Microsoft Foundry: a chat model, and `text-embedding-3-small` with that exact deployment name.

1. Copy `../api/.env.example` to `../api/.env` and add your endpoint, chat deployment name and key. Git ignores `.env`.
2. Install and ask a question (Windows PowerShell):

   ```powershell
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   .venv\Scripts\python step4_answer.py "Can I carry over sick leave?"
   ```

   On macOS or Linux, use `.venv/bin/` instead of `.venv\Scripts\`.

3. Score the app. Add `--no-rewrite` to see it without query rewriting:

   ```powershell
   .venv\Scripts\python step5_test.py
   ```

Both commands call Azure and use a small amount of credit.

### Use it from the Ask AI page

After step 2, run `.venv\Scripts\python server.py` (or `run.cmd` on Windows). It listens on http://127.0.0.1:8200. Start the [Java app and the page](../README.md#run-it), open Ask AI and choose **Leave policy**.

The policy and the company are made up.
