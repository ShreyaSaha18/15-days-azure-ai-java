"""Step 6: reword a question in the policy's own language, so the search finds the right part."""

import os

from openai import OpenAI

INSTRUCTIONS = """
You reword employees' questions so they are easier to search for in a company policy.

- Use the words the policy uses. Its headings are listed below.
- Keep the meaning the same. Do not answer the question or add facts.
- If the question is not about any heading, repeat it unchanged.
- Reply with the reworded question only.

Policy headings:
"""


def rewrite(question, chunks):
    """Used for searching only. The AI still answers the user's original question."""
    headings = "\n".join(dict.fromkeys(chunk["source"] for chunk in chunks))
    client = OpenAI(base_url=os.environ["AI_BASE_URL"], api_key=os.environ["AI_API_KEY"], timeout=30)
    response = client.chat.completions.create(
        model=os.environ["AI_MODEL"],
        temperature=0,
        messages=[
            {"role": "system", "content": INSTRUCTIONS + headings},
            {"role": "user", "content": question},
        ],
    )
    return (response.choices[0].message.content or "").strip() or question
