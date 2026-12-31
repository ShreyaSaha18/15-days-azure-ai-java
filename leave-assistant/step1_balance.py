"""Step 1: the balance tool and the date tool. Normal Python, no AI."""

import csv
from datetime import date, timedelta
from pathlib import Path

LEAVE = Path(__file__).parent / "leave.csv"
TODAY = date(2027, 2, 1)  # the made-up data belongs to this day, so the agent believes it is today

# Days for the whole year, from sections 1 and 4 of the leave policy.
YEARLY = {"Annual leave": 24, "Sick leave": 12}


def read_leave():
    with LEAVE.open(encoding="utf-8", newline="") as file:
        return [{**row, "days": int(row["days"])} for row in csv.DictReader(file)]


def get_leave_balance(kind):
    """Tool: how many days the employee has used, and how many are left."""
    if kind not in YEARLY:
        return {"error": f"Unknown kind of leave: {kind}", "kinds": list(YEARLY)}
    days = {"taken": 0, "approved": 0}
    for leave in read_leave():
        if leave["kind"] == kind:
            days[leave["status"]] += leave["days"]
    return {"kind": kind, "yearly": YEARLY[kind], **days, "left": YEARLY[kind] - sum(days.values())}


def check_notice(start, days_needed):
    """Tool: is there enough notice before a date? The AI often counts and compares wrong. Does not know public holidays."""
    if type(days_needed) is not int or days_needed < 0:
        return {"error": "Search the policy for the number of working days needed, then write it as a number"}
    try:
        day = date.fromisoformat(start)
    except (TypeError, ValueError):
        return {"error": f"Write the date like 2027-03-15, not {start}"}
    if not TODAY <= day <= TODAY + timedelta(days=730):
        return {"error": f"{start} is in the past, or more than two years away"}
    days = [TODAY + timedelta(days=n) for n in range(1, (day - TODAY).days + 1)]
    working = sum(d.weekday() < 5 for d in days)  # Monday is 0, so Friday is 4
    return {"start": start, "workingDays": working, "needed": days_needed, "enoughNotice": working >= days_needed}


def main():
    for kind in ["Annual leave", "Sick leave", "Birthday leave"]:
        print(get_leave_balance(kind))
    for start in ["2027-02-12", "2027-02-15", "2027-03-15", "15 March", "2026-01-01"]:
        print(check_notice(start, 10))


if __name__ == "__main__":
    main()
