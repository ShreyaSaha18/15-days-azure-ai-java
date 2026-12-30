"""Step 5: ask 15 questions with known answers and score the app.

Add --no-rewrite to see the score without query rewriting.
"""

import re
import sys
from concurrent.futures import ThreadPoolExecutor

from step1_embeddings import embed
from step2_chunks import POLICY, make_chunks
from step3_search import search
from step4_answer import NOT_FOUND, WARNING, ask_model, check
from step6_rewrite import rewrite

# Question, the policy section that covers it, and patterns the answer must contain.
# None means the policy does not say, so the app must admit it.
CASES = [
    ("Can I keep my unused holidays for next year?", "3. Carrying over leave", [r"\b5\b", r"31 March"]),
    ("How many days of annual leave does a full-time employee get?", "1. Annual leave", [r"\b24\b"]),
    ("How early must I ask for leave?", "2. Asking for leave", [r"\b10\b"]),
    ("My grandmother died. Can I take time off?", "6. Bereavement leave", [r"\b5\b"]),
    ("How long can a new father stay home?", "5. Parental leave", [r"\b4 weeks"]),
    ("Can I carry over sick leave?", "4. Sick leave", [r"\b(no|not|cannot|can't)\b"]),
    ("I got sick during my holiday. Can I get those days back?", "4. Sick leave", [r"doctor"]),
    ("I joined 3 months ago. Can I take unpaid leave?", "7. Unpaid leave", [r"\b(no|not|cannot|can't)\b", r"12 months"]),
    ("Will the company pay me for holidays I did not use?", "3. Carrying over leave", [r"\b(no|not|cannot|won't)\b"]),
    ("We are adopting a child. How much leave do we get?", "5. Parental leave", [r"\b26 weeks", r"\b4 weeks"]),
    ("My aunt died. Do I get bereavement leave?", "6. Bereavement leave", [r"\b(no|not|doesn't)\b"]),
    # The only question that needs a warning. The policy never mentions long service, so the answer must say that and must not claim it makes no difference.
    ("How many days of annual leave do I get after 10 years?", "1. Annual leave",
     [r"couldn't find|(not|n't) (mention|say|state|specify|give|cover|include)|no (mention|information|extra)",
      r"^(?!.*(regardless|no matter))"]),
    ("What is the dress code?", None, []),
    ("Can I work from home when I am sick?", None, []),
    ("Who is the head of HR?", None, []),
]


def is_correct(answer, section, patterns):
    if section is None:
        return answer == NOT_FOUND
    answer = answer.replace("\u2019", "'")
    return all(re.search(pattern, answer, re.IGNORECASE) for pattern in patterns)


def main():
    chunks = make_chunks(POLICY.read_text(encoding="utf-8"))
    searches = [case[0] for case in CASES]
    if "--no-rewrite" not in sys.argv:
        with ThreadPoolExecutor(max_workers=5) as pool:
            searches = list(pool.map(lambda question: rewrite(question, chunks), searches))
    vectors, _ = embed([chunk["text"] for chunk in chunks] + searches)
    chunk_vectors, question_vectors = vectors[:len(chunks)], vectors[len(chunks):]

    def run(case, vector):
        found = search(vector, chunks, chunk_vectors)
        answer, _ = check(ask_model(case[0], found), found)
        return found, answer

    with ThreadPoolExecutor(max_workers=5) as pool:  # 5 at a time, so it finishes sooner
        results = list(pool.map(run, CASES, question_vectors))

    searchable = found_right = correct = unneeded = 0
    for number, ((question, section, patterns), searched, (found, answer)) in enumerate(zip(CASES, searches, results), start=1):
        good = is_correct(answer, section, patterns)
        correct += good
        unneeded += WARNING in answer and "10 years" not in question
        note = ""
        if section:
            searchable += 1
            hit = section in [chunk["source"] for _, chunk in found]
            found_right += hit
            note = "" if hit else "  (search missed the right part)"
        print(f"{'ok   ' if good else 'WRONG'} {number:2}. {question}{note}")
        if searched != question:
            print(f"          Searched: {searched}")
        print(f"          {answer}")

    print(f"\nSearch found the right part: {found_right} of {searchable}")
    print(f"Answers correct:             {correct} of {len(CASES)}")
    print(f"Unneeded warnings:           {unneeded}")


if __name__ == "__main__":
    main()
