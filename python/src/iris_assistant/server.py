"""A standalone Iris server for apps that aren't Python: the wire protocol in docs/protocol.md over FastAPI."""

import json
import threading
from typing import Annotated, Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator

from .games import GAMES
from .log import MemoryLog, recorded
from .model import AssistantUnavailable

# PNG or JPEG: a model server's image decoder reads only these, so the browser converts anything else.
Image = Annotated[str, Field(pattern=r"^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+=*$")]
Cell = Annotated[int, Field(ge=0, le=8)]
Conversation = Annotated[str, Field(min_length=1, max_length=100)]


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: Annotated[str, Field(max_length=8000)] = ""
    # Screenshots the user asked about; a question may be only a screenshot.
    images: list[Image] = []

    @model_validator(mode="after")
    def _asks_something(self):
        if not self.content.strip() and not self.images:
            raise ValueError("Empty question")
        return self


class Chat(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The conversation the question belongs to: the server keeps it and gives the model its earlier turns.
    conversation: Conversation
    message: Question
    screen: Annotated[str, Field(max_length=2000)] | None = None


class GameTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    game: Literal[GAMES]
    event: Literal["start", "turn", "user-won", "draw", "caught", "end"]
    board: Annotated[list[Literal["x", "o"] | None], Field(min_length=9, max_length=9)] | None = None
    last: Cell | None = None
    win: list[Cell] = []
    block: list[Cell] = []
    catches: Annotated[int, Field(ge=0)] = 0
    userWins: Annotated[int, Field(ge=0)] = 0
    irisWins: Annotated[int, Field(ge=0)] = 0
    said: list[Annotated[str, Field(max_length=500)]] = []
    # The conversation the game started in: its turns come before the game's situation.
    conversation: Conversation | None = None


def create_app(assistant, prefix="/api/assistant", origins=(), log=None):
    """`log` keeps the conversations (see MemoryLog); by default they live in this process until it stops."""
    app = FastAPI(title="Iris")
    log = log or MemoryLog(assistant.persona.language.SCREENSHOT_MARK, assistant.history)
    if origins:
        app.add_middleware(CORSMiddleware, allow_origins=list(origins), allow_methods=["*"], allow_headers=["*"])

    @app.exception_handler(AssistantUnavailable)
    def unavailable(request, error):
        return JSONResponse({"error": str(error)}, status_code=503)

    @app.get(prefix)
    def status():
        return {"available": assistant.available}

    @app.post(prefix + "/open", status_code=202)
    def opened():
        # The model loads while she greets; a server that can't load it for free is left alone.
        threading.Thread(target=assistant.model.prepare, name="iris-prepare", daemon=True).start()
        return {"ok": True}

    @app.post(prefix + "/chat")
    def chat(data: Chat):
        asked = data.message.model_dump()
        messages = [*log.messages(data.conversation), {"role": "user", **asked}]

        def save(steps, action, error):
            log.save(data.conversation, asked["content"], len(asked["images"]), steps, action, error)

        events = recorded(assistant.answer(messages, data.screen), save)
        lines = (json.dumps(event, ensure_ascii=False) + "\n" for event in events)
        return StreamingResponse(lines, media_type="application/x-ndjson", headers={"Cache-Control": "no-store"})

    @app.post(prefix + "/game")
    def game(data: GameTurn):
        if data.game not in assistant.persona.games:
            return JSONResponse({"error": f"{data.game} is off"}, status_code=422)
        messages = log.messages(data.conversation) if data.conversation else []
        return assistant.play({**data.model_dump(exclude={"conversation"}), "messages": messages})

    return app
