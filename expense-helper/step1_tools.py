"""Step 1: the tools. They are normal Python functions, with no AI."""

import csv
from pathlib import Path

EXPENSES = Path(__file__).parent / "expenses.csv"


def read_expenses():
    """Reads the file. Each expense becomes a small dictionary."""
    with open(EXPENSES, encoding="utf-8", newline="") as file:
        return [
            {"date": row["date"], "item": row["item"], "category": row["category"], "amount": int(row["amount"])}
            for row in csv.DictReader(file)
        ]


def in_category(category):
    return [e for e in read_expenses() if e["category"].lower() == category.strip().lower()]


def unknown_category(category):
    """Says what is allowed, so the AI can correct itself."""
    expenses = read_expenses()
    if not expenses:
        return {"error": "There are no expenses yet"}
    return {"error": f"Unknown category: {category}", "categories": sorted({e["category"] for e in expenses})}


def add_up_expenses(category=None):
    """Tool: adds up the expenses of one category, or all of them."""
    matching = in_category(category) if category else read_expenses()
    if not matching:
        return unknown_category(category)
    name = matching[0]["category"] if category else "All"
    return {"category": name, "total": sum(e["amount"] for e in matching), "count": len(matching)}


def find_biggest_expense(category=None):
    """Tool: finds the largest expense, in one category or in all of them."""
    matching = in_category(category) if category else read_expenses()
    if not matching:
        return unknown_category(category)
    return max(matching, key=lambda e: e["amount"])


def find_smallest_expense(category=None):
    """Tool: finds the smallest expense, in one category or in all of them."""
    matching = in_category(category) if category else read_expenses()
    if not matching:
        return unknown_category(category)
    return min(matching, key=lambda e: e["amount"])


def main():
    for category in ["Food", "travel", "Pets"]:
        print(f"{category}: {add_up_expenses(category)}")
    print(f"Biggest: {find_biggest_expense()}")
    print(f"Smallest: {find_smallest_expense()}")


if __name__ == "__main__":
    main()
