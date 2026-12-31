"""Step 3: the agent. The AI keeps asking for tools until it can answer, or until it reaches the limit."""

import json
import sys

from openai import BadRequestError

from step1_tools import find_biggest_expense, find_smallest_expense, read_expenses
from step2_tool_call import FUNCTIONS, INSTRUCTIONS, TOOLS, ask_ai, run_tool

MAX_TURNS = 5  # the most times we call the AI for one question
GAVE_UP = f"I could not finish this in {MAX_TURNS} turns. Try a simpler question."
BLOCKED = "I cannot help with that. The safety filter blocked the question."


def find_tool(name, description):
    """Describes a tool that finds one expense. The category is optional."""
    category = {"type": "string", "description": "Leave out to search all expenses"}
    parameters = {"type": "object", "properties": {"category": category}}
    return {"type": "function", "function": {"name": name, "description": description, "parameters": parameters}}


AGENT_TOOLS = TOOLS + [
    find_tool("find_biggest_expense", "Finds the single largest expense, in all expenses or in one category."),
    find_tool("find_smallest_expense", "Finds the single smallest expense, in all expenses or in one category."),
]
AGENT_FUNCTIONS = {
    **FUNCTIONS,
    "find_biggest_expense": find_biggest_expense,
    "find_smallest_expense": find_smallest_expense,
}


def about_the_data():
    """Tells the AI what the file covers. Without this, it guesses categories and ignores dates."""
    expenses = read_expenses()
    if not expenses:
        return "There are no expenses yet, so say that."
    dates = sorted(e["date"] for e in expenses)
    return f"""
The categories are: {", ".join(sorted({e["category"] for e in expenses}))}. Together they cover every expense.
To compare categories, add up each one.
The expenses are from {dates[0]} to {dates[-1]}. No tool can search by date.
If the question is about a shorter time, such as one week or day, say that you cannot search by date.
Use a tool only for what its description says. Never work out an answer that no tool gives, such as a ranking.
"""


def run_agent(question):
    """Returns the answer and every step the agent took, so a person can check them."""
    messages = [{"role": "system", "content": INSTRUCTIONS + about_the_data()}, {"role": "user", "content": question}]
    steps = []
    for _ in range(MAX_TURNS):
        try:
            reply = ask_ai(messages, AGENT_TOOLS)
        except BadRequestError as error:
            if error.code != "content_filter":
                raise
            return {"answer": BLOCKED, "steps": steps}
        if not reply.tool_calls:  # no more tools needed, so this is the answer
            return {"answer": reply.content or GAVE_UP, "steps": steps}
        messages.append(reply)
        for call in reply.tool_calls:
            result = run_tool(call.function.name, call.function.arguments, AGENT_FUNCTIONS)
            steps.append({"tool": call.function.name, "arguments": call.function.arguments, "result": result})
            messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
    return {"answer": GAVE_UP, "steps": steps}


def main():
    question = " ".join(sys.argv[1:]) or "What was my biggest expense?"
    outcome = run_agent(question)
    print(f"You: {question}")
    for number, step in enumerate(outcome["steps"], start=1):
        print(f"  {number}. {step['tool']} {step['arguments']} -> {step['result']}")
    print(f"AI:  {outcome['answer']}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can print the rupee sign
    main()
