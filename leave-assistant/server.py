"""Lets the Java app use the agent over HTTP. Only this computer can reach it."""

import uvicorn
from fastapi import FastAPI, HTTPException
from openai import OpenAIError
from pydantic import BaseModel, Field

from step1_balance import YEARLY, get_leave_balance, read_leave
from step3_agent import MAX_MEMORY, TODAY, run_agent

app = FastAPI(title="Leave Assistant")


class Turn(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    answer: str = Field(min_length=1, max_length=4000)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    history: list[Turn] = Field(default=[], max_length=MAX_MEMORY)


@app.get("/leave")
def leave():
    """The page shows the same numbers that the AI gets from its tool."""
    return {"today": TODAY, "balances": [get_leave_balance(kind) for kind in YEARLY], "leave": read_leave()}


@app.post("/ask")
def ask(request: Question):
    try:
        return run_agent(request.question, [(turn.question, turn.answer) for turn in request.history])
    except OpenAIError as error:
        # Only the type: the full error text could contain the user's question.
        print(f"The AI could not answer: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="The AI could not answer") from None


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8400)
