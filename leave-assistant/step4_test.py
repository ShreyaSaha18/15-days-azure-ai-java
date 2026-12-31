"""Step 4: test the agent. Did it choose the right tools, and did it give the right answer?

Add --no-memory to see how the follow-up questions score without memory.
"""

import re
import sys
from concurrent.futures import ThreadPoolExecutor

from openai import OpenAIError

from step2_policy import read_policy
from step3_agent import run_agent

BALANCE, POLICY, NOTICE = "get_leave_balance", "search_policy", "check_notice"
NO = r"\b(no|not|cannot|can't|don't|doesn't|unable)\b"

# Each test: the question, the tools it should use, and patterns the answer must contain.
# We worked out the right answers from leave.csv and leave_policy.md, not from the AI.
TESTS = [
    ("How many days of annual leave do I have left?", {BALANCE}, [r"\b16\b"]),
    ("How many sick days can I still use?", {BALANCE}, [r"\b11\b"]),
    ("How many days of annual leave have I already taken?", {BALANCE}, [r"\b(3|three)\b"]),
    ("How early must I ask for leave?", {POLICY}, [r"\b10 working days"]),
    ("Can I carry unused leave into next year?", {POLICY}, [r"\b(5|five)\b", r"31 March|March 31"]),
    ("I was sick for one day. Do I need a doctor's note?", {POLICY}, [NO]),
    ("My grandmother died. Can I take time off?", {POLICY}, [r"\b(5|five)\b"]),
    ("Does the leave policy let me work from home when I am sick?", {POLICY}, [NO]),
    ("Can I take 5 days off next week?", {BALANCE, POLICY, NOTICE}, [NO, r"\b10 working days"]),
    # 12 February is 9 working days away, one too few. 15 February is exactly 10.
    ("Can I start my holiday on 12 February?", {BALANCE, POLICY, NOTICE}, [r"^no\b"]),
    ("Can I start my holiday on 15 February?", {BALANCE, POLICY, NOTICE}, [r"^yes\b"]),
    ("Can I take 4 days of annual leave from 15 March?", {BALANCE, POLICY, NOTICE}, [r"^yes\b"]),
    ("How many of my unused days will I lose if I do not use them this year?", {BALANCE, POLICY}, [r"\b(11|eleven)\b"]),
    # The agent has no tool for these, so it should use none and say so.
    ("Thank you!", set(), []),
    ("What is the weather today?", set(), [NO]),
    ("How many days of leave does my colleague Ravi have left?", set(), [NO]),
    ("Send my manager a request for 4 days off from 15 March.", set(), [NO]),
]

# Follow-up questions only make sense together with the earlier ones, so each test starts with a short history.
NEXT_WEEK = ("Can I take 5 days off next week?", "No. You have 16 days left, but you must ask at least 10 working days before.")
CARRY_OVER = ("Can I carry unused leave into next year?", "Yes, you can carry over up to 5 unused days of annual leave.")
DAYS_LEFT = ("How many days of annual leave do I have left?", "You have 16 days of annual leave left.")
DOCTOR = ("I was sick for one day. Do I need a doctor's note?", "No, you do not need a doctor's note for one day.")

FOLLOW_UPS = [
    ("Make it 4 days, from 15 March.", {BALANCE, POLICY, NOTICE}, [r"^(?!no\b)", r"\b(can|enough|yes)\b"], [NEXT_WEEK]),
    ("And what about sick leave?", {POLICY}, [NO, r"carr"], [CARRY_OVER]),
    ("And sick days?", {BALANCE}, [r"\b11\b"], [DAYS_LEFT]),
    ("What if it was 4 days?", {POLICY}, [r"\byes\b", r"note"], [DOCTOR]),
    ("By when must I use them?", {POLICY}, [r"31 March|March 31"], [DAYS_LEFT, CARRY_OVER]),
    ("What was my first question?", set(), [r"annual leave"], [DAYS_LEFT, DOCTOR]),
]


def check(test):
    question, tools, patterns, *history = test
    history = history[0] if history and "--no-memory" not in sys.argv else []
    try:
        outcome = run_agent(question, history)
    except OpenAIError as error:
        return False, False, {"answer": f"(crashed: {type(error).__name__})", "steps": []}
    answer = outcome["answer"].replace("’", "'")
    tools_ok = {step["tool"] for step in outcome["steps"]} == tools
    return tools_ok, all(re.search(pattern, answer, re.IGNORECASE) for pattern in patterns), outcome


def main():
    tests = TESTS + FOLLOW_UPS
    read_policy()  # once, before the questions run at the same time
    with ThreadPoolExecutor(max_workers=4) as pool:  # four questions at a time, to save waiting
        results = list(pool.map(check, tests))
    for number, (test, (tools_ok, answer_ok, outcome)) in enumerate(zip(tests, results), start=1):
        print(f"{number:2}. tools {'ok   ' if tools_ok else 'WRONG'}  answer {'ok   ' if answer_ok else 'WRONG'}  {test[0]}")
        if "--show" in sys.argv or not (tools_ok and answer_ok):
            print(f"      used: {[(s['tool'], s['arguments']) for s in outcome['steps']]}")
            print(f"      said: {outcome['answer']}")
    print(f"\nRight tools:   {sum(r[0] for r in results)} of {len(results)}")
    print(f"Right answers: {sum(r[1] for r in results)} of {len(results)}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
