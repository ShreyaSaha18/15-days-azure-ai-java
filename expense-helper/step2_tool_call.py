"""Step 2: the AI chooses a tool, Python runs it, and the AI answers from the result."""

import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

from step1_tools import add_up_expenses

# Use the same private settings as the Java app. Git ignores that file.
load_dotenv(Path(__file__).parent.parent / "api" / ".env")

INSTRUCTIONS = """
You help a person understand their expenses. Amounts are in Indian rupees (₹).
Get every number from a tool. Never guess a number.
If no tool can answer the question, say that you cannot help with it.
Answer in 1 or 2 short sentences.
"""

# What we tell the AI about our tools. It sees this description, never the Python code.
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "add_up_expenses",
            "description": "Adds up the expenses of one category, or all expenses.",
            "parameters": {
                "type": "object",
                "properties": {"category": {"type": "string", "description": "Leave out to add up all expenses"}},
            },
        },
    }
]

# The only functions the AI may use.
FUNCTIONS = {"add_up_expenses": add_up_expenses}


def ask_ai(messages, tools=TOOLS):
    """Sends the conversation and the list of tools. The reply is an answer or a request for tools."""
    client = OpenAI(base_url=os.environ["AI_BASE_URL"], api_key=os.environ["AI_API_KEY"], timeout=30)
    response = client.chat.completions.create(
        model=os.environ["AI_MODEL"], temperature=0, messages=messages, tools=tools
    )
    return response.choices[0].message


def run_tool(name, arguments, functions=FUNCTIONS):
    """The AI only asks. This is where Python checks the request and does the work."""
    if name not in functions:
        return {"error": f"Unknown tool: {name}"}
    try:
        return functions[name](**json.loads(arguments))
    except (ValueError, TypeError, AttributeError):  # broken JSON, or missing or wrong inputs
        return {"error": f"Wrong inputs for {name}"}


def main():
    question = " ".join(sys.argv[1:]) or "How much did I spend on food?"
    messages = [{"role": "system", "content": INSTRUCTIONS}, {"role": "user", "content": question}]
    print(f"You:     {question}")

    reply = ask_ai(messages)
    if reply.tool_calls:
        messages.append(reply)
        for call in reply.tool_calls:
            result = run_tool(call.function.name, call.function.arguments)
            print(f"AI asks: {call.function.name} {call.function.arguments}")
            print(f"Python:  {result}")
            messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
        reply = ask_ai(messages)

    # With only two calls to the AI, it may still want another tool here. Step 3 fixes that with a loop.
    print(f"AI:      {reply.content or '(wants another tool)'}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can print the rupee sign
    main()
