"""Step 1: turn sentences into numbers, then compare their meanings."""

import math
import os
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

# Use the same private settings as the Java app. Git ignores that file.
load_dotenv(Path(__file__).parent.parent / "api" / ".env")

MODEL = "text-embedding-3-small"

PAIRS = [
    ("I want my money back", "Please give me a refund"),
    ("I want my money back", "I want my book back"),
    ("leave days", "holiday allowance"),
    ("leave days", "salary payment"),
    ("Leave is paid", "Leave is not paid"),
]


def embed(texts):
    """Sends texts to Azure and gets back one list of numbers for each text."""
    client = OpenAI(base_url=os.environ["AI_BASE_URL"], api_key=os.environ["AI_API_KEY"], timeout=30)
    response = client.embeddings.create(model=MODEL, input=texts)
    return [item.embedding for item in response.data], response.usage.total_tokens


def similarity(a, b):
    """Cosine similarity: close to 1 means the two lists point the same way."""
    dot = sum(x * y for x, y in zip(a, b))
    length_a = math.sqrt(sum(x * x for x in a))
    length_b = math.sqrt(sum(y * y for y in b))
    return dot / (length_a * length_b)


def main():
    # Each different sentence only needs to be sent once.
    texts = list(dict.fromkeys(text for pair in PAIRS for text in pair))
    vectors, tokens = embed(texts)
    numbers = dict(zip(texts, vectors))

    first = texts[0]
    print(f'"{first}" became {len(numbers[first])} numbers.')
    print("The first 5 are:", [round(n, 3) for n in numbers[first][:5]])
    print()

    for a, b in PAIRS:
        print(f"{similarity(numbers[a], numbers[b]):.2f}  {a}  <->  {b}")

    print(f"\nTokens used: {tokens}")


if __name__ == "__main__":
    main()
