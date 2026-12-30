"""Step 3: find the 3 chunks whose meaning is closest to a question."""

import sys

from step1_embeddings import embed, similarity
from step2_chunks import POLICY, make_chunks

TOP = 3
DEFAULT_QUESTION = "Can I keep my unused holidays for next year?"


def search(question_vector, chunks, chunk_vectors):
    """Scores every chunk against the question and returns the best few, closest first."""
    scored = [(similarity(question_vector, vector), chunk) for chunk, vector in zip(chunks, chunk_vectors)]
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return scored[:TOP]


def main():
    questions = sys.argv[1:] or [DEFAULT_QUESTION]
    chunks = make_chunks(POLICY.read_text(encoding="utf-8"))

    # The questions and the chunks must use the same model, or the numbers cannot be compared.
    vectors, tokens = embed([chunk["text"] for chunk in chunks] + questions)
    chunk_vectors, question_vectors = vectors[:len(chunks)], vectors[len(chunks):]

    for question, vector in zip(questions, question_vectors):
        print(f"Question: {question}")
        for score, chunk in search(vector, chunks, chunk_vectors):
            preview = chunk["text"].split("\n", 1)[1][:60]
            print(f"  {score:.2f}  {chunk['source']}: {preview}...")
        print()
    print(f"Tokens used: {tokens}")


if __name__ == "__main__":
    main()
