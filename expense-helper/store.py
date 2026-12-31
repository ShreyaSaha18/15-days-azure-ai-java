"""Saves the user's expenses. The page can change them here; the AI has no tool that can."""

import csv
import os
import shutil
import time
from pathlib import Path
from threading import Lock
from uuid import uuid4

EXAMPLE = Path(__file__).parent / "expenses.csv"  # never changed, because step4_test.py depends on it
FILE = Path(__file__).parent / "my_expenses.csv"  # the working copy. Git ignores it.
COLUMNS = ["id", "date", "item", "category", "amount"]
lock = Lock()  # one change at a time, so two changes cannot overwrite each other


def _read(path):
    with open(path, encoding="utf-8", newline="") as file:
        return [{**row, "amount": int(row["amount"])} for row in csv.DictReader(file)]


def _save(expenses):
    """Writes a new file, then swaps it in, so a crash never leaves half a file."""
    new = FILE.with_suffix(".tmp")
    with open(new, "w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, COLUMNS)
        writer.writeheader()
        writer.writerows(expenses)
    for attempt in range(10):
        try:
            return os.replace(new, FILE)
        except PermissionError:  # Windows refuses while the agent is reading the file
            if attempt == 9:
                raise
            time.sleep(0.05)


def _load():
    if not FILE.exists():
        _save([{"id": uuid4().hex, **row} for row in _read(EXAMPLE)])
    return _read(FILE)


def _same_spelling(category, expenses):
    """Uses the spelling that exists already, so "food" joins "Food"."""
    return next((e["category"] for e in expenses if e["category"].lower() == category.lower()), category)


def all_expenses():
    with lock:
        return _load()


def add(new):
    """Adds one or more expenses together: all of them are saved, or none."""
    with lock:
        expenses = _load()
        added = []
        for values in new:
            category = _same_spelling(values["category"], expenses + added)
            added.append({"id": uuid4().hex, **values, "category": category})
        _save(expenses + added)
        return added


def update(expense_id, values):
    """Returns the changed expense, or None if it does not exist."""
    with lock:
        expenses = _load()
        for expense in expenses:
            if expense["id"] == expense_id:
                others = [e for e in expenses if e is not expense]
                expense.update(values, category=_same_spelling(values["category"], others))
                _save(expenses)
                return expense


def delete(expense_id):
    """Returns the deleted expense, or None if it does not exist."""
    with lock:
        expenses = _load()
        gone = next((e for e in expenses if e["id"] == expense_id), None)
        if gone:
            _save([e for e in expenses if e is not gone])
        return gone


def rename_category(old, new):
    """Renames a category everywhere. If the new name exists already, the two are joined."""
    with lock:
        expenses = _load()
        new = _same_spelling(new, [e for e in expenses if e["category"] != old])
        for expense in expenses:
            if expense["category"] == old:
                expense["category"] = new
        _save(expenses)
        return expenses


def _back_up():
    """Keeps one copy before everything is replaced. An empty list never replaces a good copy."""
    if _load():
        shutil.copy(FILE, FILE.with_suffix(".backup.csv"))


def clear():
    """Removes every expense, so the user can start with their own."""
    with lock:
        _back_up()
        _save([])
        return []


def restore_example():
    """Replaces everything with the example expenses."""
    with lock:
        _back_up()
        _save([{"id": uuid4().hex, **row} for row in _read(EXAMPLE)])
        return _read(FILE)
