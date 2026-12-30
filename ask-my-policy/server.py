"""Lets the Java app ask policy questions over HTTP. Only this computer can reach it."""

from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, HTTPException
from openai import OpenAIError
from pydantic import BaseModel, Field

from step1_embeddings import embed
from step2_chunks import POLICY, make_chunks
from step4_answer import NOT_FOUND, answer_question

policy = {}


@asynccontextmanager
async def read_policy(app):
    # Done once at the start, so each question only needs numbers for itself.
    policy["chunks"] = make_chunks(POLICY.read_text(encoding="utf-8"))
    policy["vectors"], _ = embed([chunk["text"] for chunk in policy["chunks"]])
    yield


app = FastAPI(title="Ask My Policy", lifespan=read_policy)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=500)


@app.post("/ask")
def ask(request: Question):
    try:
        answer, sources = answer_question(request.question, policy["chunks"], policy["vectors"])
    except (OpenAIError, ValueError) as error:  # Azure is unavailable, or its reply was not valid JSON
        # Only the type: the full error text could contain the user's question.
        print(f"No usable answer: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="The AI could not answer") from None
    return {"answer": answer, "found": answer != NOT_FOUND, "sources": sources}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8200)
