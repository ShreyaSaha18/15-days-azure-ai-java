"""Step 3: the agent. The AI chooses which tools to use, or none."""

import json
import os
import sys

from openai import BadRequestError, OpenAI

from step1_balance import TODAY, YEARLY, check_notice, get_leave_balance
from step2_policy import HEADINGS, search_policy  # this also loads the private settings

MAX_TURNS = 5  # the most times we call the AI for one question
MAX_MEMORY = 6  # the most earlier questions we send again
GAVE_UP = f"I could not finish this in {MAX_TURNS} turns. Try a simpler question."
BLOCKED = "I cannot help with that. The safety filter blocked the question."

INSTRUCTIONS = f"""
You help one employee with their leave. Today is {TODAY:%A} {TODAY}.
Get the employee's own days from get_leave_balance, and every rule from search_policy. Never guess either.
Never count or compare working days yourself: check_notice does that.
You can only see this employee's days. If they ask about another person's days, say that you cannot see them.
If they ask to take annual leave on certain days, check three things:
the days they have left, the rule about asking for leave, and then check_notice with the number from that rule.
If enoughNotice is false, the answer is no.
For other questions, use only the tool that has the answer.
If the question can be answered with yes or no, start with that word. Say yes only if the days left and every rule allow it.
If they ask how many, work out that number and say it first.
Use the earlier messages to understand what a follow-up question means. For facts, use the tools again.
If the policy parts do not answer the question, say that the policy does not mention it.
You cannot prepare, send, change or cancel leave. If they ask for that, use no tool and say that you cannot do it.
If no tool can help with the question, say that you cannot help with it.
Answer in 1 to 3 short sentences.
"""

# What the AI sees. The descriptions must make the difference between the two tools clear.
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_leave_balance",
            "description": "This employee's own days: how many are taken, approved and left this year. Knows no rules.",
            "parameters": {
                "type": "object",
                "properties": {"kind": {"type": "string", "enum": list(YEARLY)}},
                "required": ["kind"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_policy",
            "description": "Searches the company leave policy, which has the rules for everyone. Knows nothing about this employee. "
            f"Its headings are: {', '.join(HEADINGS)}.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "The rule to look for. Use the words of the closest heading"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_notice",
            "description": "Checks if there is enough notice before the first day of leave. Search the policy for the rule first.",
            "parameters": {
                "type": "object",
                "properties": {
                    "start": {"type": "string", "description": "The first day of leave, written like 2027-03-15"},
                    "days_needed": {"type": "integer", "description": "The working days of notice that the policy asks for"},
                },
                "required": ["start", "days_needed"],
            },
        },
    },
]

# The only functions the AI may use. All three only read.
FUNCTIONS = {
    "get_leave_balance": get_leave_balance,
    "search_policy": search_policy,
    "check_notice": check_notice,
}


def ask_ai(messages):
    """Sends the conversation and the tools. The reply is an answer or a request for tools."""
    client = OpenAI(base_url=os.environ["AI_BASE_URL"], api_key=os.environ["AI_API_KEY"], timeout=30)
    response = client.chat.completions.create(
        model=os.environ["AI_MODEL"], temperature=0, messages=messages, tools=TOOLS
    )
    return response.choices[0].message


def run_tool(name, arguments):
    """The AI only asks. This is where Python checks the request and does the work."""
    if name not in FUNCTIONS:
        return {"error": f"Unknown tool: {name}"}
    try:
        inputs = json.loads(arguments)
        return FUNCTIONS[name](**inputs)
    except (ValueError, TypeError):  # broken JSON, or missing or wrong inputs
        return {"error": f"Wrong inputs for {name}"}


def remember(history):
    """The AI remembers nothing between questions, so we send the earlier ones again. history holds (question, answer) pairs."""
    messages = []
    for question, answer in history[-MAX_MEMORY:]:
        if answer != BLOCKED:  # sending a blocked question again would block this one too
            messages += [{"role": "user", "content": question}, {"role": "assistant", "content": answer}]
    return messages


def run_agent(question, history=()):
    """Returns the answer and every step the agent took, so a person can check them."""
    messages = [{"role": "system", "content": INSTRUCTIONS}, *remember(history), {"role": "user", "content": question}]
    steps = []
    for _ in range(MAX_TURNS):
        try:
            reply = ask_ai(messages)
        except BadRequestError as error:
            if error.code != "content_filter":
                raise
            return {"answer": BLOCKED, "steps": steps}
        if not reply.tool_calls:  # no more tools needed, so this is the answer
            return {"answer": reply.content or GAVE_UP, "steps": steps}
        messages.append(reply)
        for call in reply.tool_calls:
            result = run_tool(call.function.name, call.function.arguments)
            steps.append({"tool": call.function.name, "arguments": call.function.arguments, "result": result})
            messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
    return {"answer": GAVE_UP, "steps": steps}


def main():
    question = " ".join(sys.argv[1:]) or "Can I take 5 days off next week?"
    outcome = run_agent(question)
    print(f"You: {question}")
    for number, step in enumerate(outcome["steps"], start=1):
        result = step["result"]
        found = ", ".join(part.split("\n")[0] for part in result["parts"]) if "parts" in result else result
        print(f"  {number}. {step['tool']} {step['arguments']} -> {found}")
    print(f"AI:  {outcome['answer']}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
