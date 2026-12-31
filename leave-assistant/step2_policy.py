"""Step 2: the policy tool. It knows the rules for everyone. The search is the one from Ask My Policy."""

import sys
from functools import cache
from pathlib import Path

# Let Python find the files of our earlier project.
sys.path.append(str(Path(__file__).parent.parent / "ask-my-policy"))

from step1_embeddings import embed
from step2_chunks import POLICY, make_chunks, read_sections
from step3_search import search


# The policy's own headings, such as "Asking for leave". The AI searches better when it knows these words.
HEADINGS = [heading.split(". ", 1)[1] for heading, _ in read_sections(POLICY.read_text(encoding="utf-8"))]


@cache  # turn the policy into numbers once, then remember them
def read_policy():
    chunks = make_chunks(POLICY.read_text(encoding="utf-8"))
    vectors, _ = embed([chunk["text"] for chunk in chunks])
    return chunks, vectors


def search_policy(query):
    """Tool: the 3 parts of the policy whose meaning is closest to the query."""
    if not isinstance(query, str) or not query.strip():
        return {"error": "Write what to search for"}
    chunks, vectors = read_policy()
    question_vector = embed([query])[0][0]
    return {"parts": [chunk["text"] for _, chunk in search(question_vector, chunks, vectors)]}


def main():
    query = " ".join(sys.argv[1:]) or "carry over unused leave"
    print(f"Search: {query}\n")
    for part in search_policy(query)["parts"]:
        print(part, "\n")


if __name__ == "__main__":
    main()
