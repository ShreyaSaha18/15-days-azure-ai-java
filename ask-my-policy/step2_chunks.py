"""Step 2: cut the policy into small parts (chunks) that are easy to search."""

import re
from pathlib import Path

POLICY = Path(__file__).parent / "leave_policy.md"
MAX_WORDS = 80


def read_sections(text):
    """Cuts the policy at each heading. Returns (heading, body) pairs."""
    sections = []
    for part in text.split("\n## ")[1:]:  # [0] is only the title
        heading, body = part.split("\n", 1)
        sections.append((heading.strip(), body.strip()))
    return sections


def split_body(body):
    """Cuts a long section between sentences. Each new part repeats the last sentence of the one before."""
    parts, current = [], []
    for sentence in re.split(r"(?<=[.!?])\s+", body):
        if current and len(" ".join(current + [sentence]).split()) > MAX_WORDS:
            parts.append(" ".join(current))
            current = current[-1:]  # the overlap
        current.append(sentence)
    parts.append(" ".join(current))
    return parts


def make_chunks(text):
    """Each chunk keeps its heading, so we can show where an answer came from."""
    return [
        {"source": heading, "text": f"{heading}\n{part}"}
        for heading, body in read_sections(text)
        for part in split_body(body)
    ]


def main():
    chunks = make_chunks(POLICY.read_text(encoding="utf-8"))
    print(f"The policy became {len(chunks)} chunks.\n")
    for number, chunk in enumerate(chunks, start=1):
        print(f"--- Chunk {number} ({len(chunk['text'].split())} words)")
        print(chunk["text"], "\n")


if __name__ == "__main__":
    main()
