"""Lets the Java app read and change the expenses, and ask the agent. Only this computer can reach it."""

from datetime import date
from typing import Annotated

import uvicorn
from fastapi import FastAPI, HTTPException
from openai import OpenAIError
from pydantic import AfterValidator, BaseModel, Field, StringConstraints

import step1_tools
import store
from step3_agent import run_agent

step1_tools.EXPENSES = store.FILE  # on the page, the agent reads the user's expenses, not the example
store.all_expenses()  # makes that file the first time

app = FastAPI(title="Expense Helper")


def not_all(name):
    if name.lower() == "all":
        raise ValueError("All already means every category")
    return name


def one_line(text):
    if not text.isprintable():
        raise ValueError("Use one line of text")
    return text


def text(longest):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=longest), AfterValidator(one_line)]


Category = Annotated[text(30), AfterValidator(not_all)]


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=300)


class NewExpense(BaseModel):
    date: date
    item: text(80)
    category: Category
    amount: int = Field(ge=1, le=10_000_000)


class NewExpenses(BaseModel):
    expenses: list[NewExpense] = Field(min_length=1, max_length=50)


class Rename(BaseModel):
    old: str
    new: Category


def found(expense):
    if expense is None:
        raise HTTPException(status_code=404, detail="This expense does not exist")
    return expense


@app.get("/expenses")
def expenses():
    return store.all_expenses()


@app.post("/expenses")
def add(new: NewExpenses):
    return store.add(new.model_dump(mode="json")["expenses"])


@app.delete("/expenses")
def clear():
    return store.clear()


@app.put("/expenses/example")
def restore_example():
    return store.restore_example()


@app.put("/expenses/{expense_id}")
def update(expense_id: str, expense: NewExpense):
    return found(store.update(expense_id, expense.model_dump(mode="json")))


@app.delete("/expenses/{expense_id}")
def delete(expense_id: str):
    return found(store.delete(expense_id))


@app.put("/categories")
def rename_category(names: Rename):
    return store.rename_category(names.old, names.new)


@app.post("/ask")
def ask(request: Question):
    try:
        return run_agent(request.question)
    except OpenAIError as error:
        # Only the type: the full error text could contain the user's question.
        print(f"The AI could not answer: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="The AI could not answer") from None


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8300)
