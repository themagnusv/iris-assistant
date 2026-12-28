"""Iris answers questions from the app's guide through an OpenAI-compatible chat model.

The whole guide goes into every request: the model server's prompt cache keeps it, so only the first question after
the model loads pays for reading it. The reply JSON is read while it streams, so each step reaches the browser as soon
as its highlight is known.
"""

import json
import logging
import threading

from pydantic_core import from_json

from . import games
from .model import AssistantUnavailable
from .persona import MOODS

logger = logging.getLogger("iris")


class Assistant:
    def __init__(self, model, persona, history=10, answer_tokens=800):
        self.model = model
        self.persona = persona
        self.system = persona.instructions()
        self.reply_format = persona.reply_format()
        # The guide may fill much of the model's context; older turns are dropped first.
        self.history = history
        self.answer_tokens = answer_tokens
        self._warming = threading.Lock()

    @property
    def available(self):
        return self.model.available

    def warm_up(self):
        """Has the model server load the model and read the guide, so the first question doesn't wait for either.

        Iris calls it when she wakes; concurrent wake-ups share one request.
        """
        if not self.available or not self._warming.acquire(blocking=False):
            return
        try:
            for _ in self._stream([{"role": "user", "content": self.persona.language.HELLO}], answer_tokens=1):
                pass
        except AssistantUnavailable as error:
            logger.warning("Iris warm-up failed: %s", error.__cause__ or error)
        finally:
            self._warming.release()

    def answer(self, messages, screen=None):
        """Opens the model's stream (errors surface here, before any response is sent) and yields reply events.

        `screen` is what the user's page shows now; it goes with the question only, so the history stays as asked.
        """
        if screen:
            *earlier, asked = messages
            question = self.persona.language.SCREEN.format(screen=screen, question=asked["content"])
            messages = [*earlier, {**asked, "content": question}]
        return _events(self._stream(messages), self.persona)

    def play(self, turn):
        """Iris's turn in a game: her move (a free cell, for tic-tac-toe) and what she says about it."""
        language = self.persona.language
        cells = games.free_cells(turn) if games.moves(turn) else []
        chars = games.line_chars(turn)
        messages = [*turn.get("messages", []), {"role": "user", "content": games.situation(turn, language)}]
        reply_format = games.reply_format(cells, MOODS, chars)
        text = "".join(self._stream(messages, response_format=reply_format, temperature=0.7))
        try:
            reply = json.loads(text)
        except ValueError as error:
            raise AssistantUnavailable(language.NO_MOVE.format(name=self.persona.name)) from error
        if not isinstance(reply, dict):
            raise AssistantUnavailable(language.NO_MOVE.format(name=self.persona.name))
        return games.read_reply(reply, cells, MOODS, chars)

    def _stream(self, messages, answer_tokens=None, response_format=None, temperature=0.4):
        return self.model.stream(
            [_wire(message) for message in messages[-self.history :]],
            self.system,
            response_format or self.reply_format,
            answer_tokens or self.answer_tokens,
            temperature,
        )


def _wire(message):
    """A chat message as the model server takes it: screenshots go first as OpenAI image parts, then the text."""
    images = message.get("images")
    if not images:
        return {"role": message["role"], "content": message["content"]}
    parts = [{"type": "image_url", "image_url": {"url": image}} for image in images]
    if message["content"]:
        parts.append({"type": "text", "text": message["content"]})
    return {"role": message["role"], "content": parts}


def _events(chunks, persona):
    """Reply events from the model's JSON as it grows: a step once its highlight is complete, then its text."""
    reply, written, acted = "", [], False
    for chunk in chunks:
        reply += chunk
        try:
            partial = from_json(reply, allow_partial="trailing-strings")
        except ValueError:
            continue
        if not isinstance(partial, dict):
            continue
        # The action is whole once "steps" follows it; before that it may be a cut-off string.
        action = partial.get("action")
        if not acted and "steps" in partial:
            acted = True
            if action in persona.actions and action != "none":
                yield {"kind": "action", "action": action}
        for index, step in enumerate(partial.get("steps") or []):
            # "say" appears only after the highlight and mood values are complete.
            if not isinstance(step, dict) or not isinstance(step.get("say"), str):
                break
            if index == len(written):
                highlight, mood = step.get("highlight"), step.get("mood")
                yield {
                    "kind": "step",
                    "index": index,
                    "highlight": highlight if highlight in persona.targets else None,
                    "mood": mood if mood in MOODS else "neutral",
                }
                written.append(0)
            if len(step["say"]) > written[index]:
                yield {"kind": "text", "index": index, "text": step["say"][written[index] :]}
                written[index] = len(step["say"])
