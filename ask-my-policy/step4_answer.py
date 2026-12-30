"""Step 4: let the AI answer a question using only the chunks we found."""

import json
import os
import sys

from openai import OpenAI

from step1_embeddings import embed
from step2_chunks import POLICY, make_chunks
from step3_search import DEFAULT_QUESTION, search
from step6_rewrite import rewrite

NOT_FOUND = "I couldn't find that in the policy."
WARNING = "Please check with HR: the policy does not mention"

INSTRUCTIONS = """
You answer employees' questions about the company leave policy in simple English.
Use only the numbered policy parts you are given. Do not use anything else you know.

Reply in JSON, filling in the fields in this order:
{"notMentioned": "", "answer": "...", "sources": [1]}

- notMentioned: a detail in the question that could change the answer, but that the parts say nothing about.
  Write it as a short phrase, such as "night shifts". Most questions have no such detail, so leave it empty.
  Also leave it empty if the parts cover the detail in other words, or if a rule or list in the parts settles it.
- answer: the policy's rule in 1 to 3 short sentences. Start with yes or no if the question asks for it.
  Do not repeat the notMentioned detail here.
  Never say that a detail makes no difference unless the parts say so.
- sources: the numbers of the parts that contain your answer.

If the parts have no rule that answers the question, reply {"notMentioned": "", "answer": "", "sources": []}
"""


def ask_model(question, found):
    """Sends the question and the found chunks to the chat model. Returns its JSON reply."""
    parts = "\n\n".join(f"[{number}] {chunk['text']}" for number, (_, chunk) in enumerate(found, start=1))
    client = OpenAI(base_url=os.environ["AI_BASE_URL"], api_key=os.environ["AI_API_KEY"], timeout=30)
    response = client.chat.completions.create(
        model=os.environ["AI_MODEL"],
        temperature=0,  # steady answers, not creative ones
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": INSTRUCTIONS},
            {"role": "user", "content": f"Policy parts:\n{parts}\n\nQuestion: {question}"},
        ],
    )
    return json.loads(response.choices[0].message.content)


def check(reply, found):
    """Our rule: no real source means no answer. Returns (answer, source headings)."""
    numbers = [n for n in reply.get("sources") or [] if n in range(1, len(found) + 1)]
    answer = (reply.get("answer") or "").strip()
    if not answer or not numbers:
        return NOT_FOUND, []
    # The AI does not always warn the user by itself, so we add the warning here.
    missing = (reply.get("notMentioned") or "").strip().rstrip(".")
    if missing:
        answer += f" {WARNING} {missing}."
    headings = [found[n - 1][1]["source"] for n in numbers]
    return answer, list(dict.fromkeys(headings))  # name each heading once


def answer_question(question, chunks, chunk_vectors):
    """The whole of RAG: reword, search, answer, check. Returns (answer, source headings)."""
    vectors, _ = embed([rewrite(question, chunks)])
    found = search(vectors[0], chunks, chunk_vectors)
    return check(ask_model(question, found), found)


def main():
    questions = sys.argv[1:] or [DEFAULT_QUESTION]
    chunks = make_chunks(POLICY.read_text(encoding="utf-8"))
    chunk_vectors, _ = embed([chunk["text"] for chunk in chunks])

    for question in questions:
        answer, sources = answer_question(question, chunks, chunk_vectors)
        print(f"You: {question}")
        print(f"AI:  {answer}")
        if sources:
            print(f"     Source: {', '.join(sources)}")
        print()


if __name__ == "__main__":
    main()
