"""Step 1: the tools. They are normal Python functions, with no AI."""

import csv
import re
from pathlib import Path

EXPENSES = Path(__file__).parent / "expenses.csv"


def read_expenses():
    """Reads the file. Each expense becomes a small dictionary."""
    with open(EXPENSES, encoding="utf-8", newline="") as file:
        return [
            {"date": row["date"], "item": row["item"], "category": row["category"], "amount": int(row["amount"])}
            for row in csv.DictReader(file)
        ]


def find(category=None, month=None):
    """The expenses of one category, one month, both, or all. A month looks like 2027-01."""
    return [
        e for e in read_expenses()
        if (not category or e["category"].lower() == category.strip().lower())
        and (not month or e["date"].startswith(month))  # 2027-01-05 starts with 2027-01
    ]


def problem_with(category, month):
    """Says what is wrong with the inputs, so the AI can correct itself. None means they are fine."""
    if not read_expenses():
        return {"error": "There are no expenses yet"}
    if category and not find(category):
        return {"error": f"Unknown category: {category}", "categories": sorted({e["category"] for e in read_expenses()})}
    if month and not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month):
        return {"error": f"Write the month like 2027-01, not {month}"}


def add_up_expenses(category=None, month=None):
    """Tool: adds up the expenses of one category, one month, both, or all of them."""
    problem = problem_with(category, month)
    if problem:
        return problem
    found = find(category, month)
    name = find(category)[0]["category"] if category else "All"
    result = {"category": name, "total": sum(e["amount"] for e in found), "count": len(found)}
    return {**result, "month": month} if month else result


def find_one(choose, category, month):
    """Picks one expense. choose is max for the biggest and min for the smallest."""
    problem = problem_with(category, month)
    if problem:
        return problem
    found = find(category, month)
    if not found:
        return {"error": "There are no expenses for this category and month"}
    return choose(found, key=lambda e: e["amount"])


def find_biggest_expense(category=None, month=None):
    """Tool: finds the largest expense, in one category, one month, both, or all of them."""
    return find_one(max, category, month)


def find_smallest_expense(category=None, month=None):
    """Tool: finds the smallest expense, in one category, one month, both, or all of them."""
    return find_one(min, category, month)


def main():
    for category in ["Food", "travel", "Pets"]:
        print(f"{category}: {add_up_expenses(category)}")
    print(f"Food in December: {add_up_expenses('Food', '2026-12')}")
    print(f"Biggest: {find_biggest_expense()}")
    print(f"Smallest: {find_smallest_expense()}")


if __name__ == "__main__":
    main()
