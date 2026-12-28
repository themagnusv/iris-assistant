"""Iris's turns in the games she plays with the user.

A game turn goes to the model as one more user message after the chat, with the same system prompt: the model server's
prompt cache keeps the guide, so a turn costs only its own few tokens. The browser keeps the rules and sends the facts
(board, the cells that win or must be blocked); the model picks a free cell and says something about it.
"""

import random
import re

GAMES = ("tic-tac-toe", "catch-mouse")
# The model ignores the word limit in catch-the-mouse and rambles until the reply is cut mid-JSON; the grammar holds a
# line to what fits two or three lines of her bubble.
LINE_CHARS = 140
# Catches come every couple of seconds: a catch line is an exclamation she finishes typing before the next one.
CATCH_LINE_CHARS = 80
# Format words the model sometimes appends to a line ("… action: none"), even after a line break.
FORMAT_WORDS = re.compile(r"\s*\b(action|cell)\s*:.*$", re.IGNORECASE | re.DOTALL)


def free_cells(turn):
    cells = turn.get("board") or []
    return [cell for cell, mark in enumerate(cells) if not mark]


def moves(turn):
    return turn["game"] == "tic-tac-toe" and turn["event"] in ("start", "turn") and bool(free_cells(turn))


def board(cells):
    rows = [cells[start : start + 3] for start in (0, 3, 6)]
    marks = {"x": "✕", "o": "◯"}
    return "\n".join(
        " | ".join(marks.get(mark, str(start * 3 + cell + 1)) for cell, mark in enumerate(row))
        for start, row in enumerate(rows)
    )


def numbers(cells):
    return ", ".join(str(cell + 1) for cell in cells)


def quick(turn):
    return turn["game"] == "catch-mouse" and turn["event"] == "caught"


def line_chars(turn):
    return CATCH_LINE_CHARS if quick(turn) else LINE_CHARS


def situation(turn, locale, angle=None):
    """The turn as the model reads it, in the persona's language."""
    line = locale.LINE.format(words=8 if quick(turn) else 12)
    play = locale.tic_tac_toe if turn["game"] == "tic-tac-toe" else locale.catch_mouse
    lines = [locale.GAME.format(title=locale.GAMES[turn["game"]]["title"]), play(turn, line)]
    if turn["event"] != "end":
        lines.append(locale.ANGLE.format(angle=angle or random.choice(locale.ANGLES)))
    said = turn.get("said") or []
    if said:
        lines.append(locale.SAID + " / ".join(said))
    return "\n".join(lines)


def reply_format(cells, moods, chars=LINE_CHARS):
    cell = {"type": "integer", "enum": [cell + 1 for cell in cells]} if cells else {"type": "null"}
    return {
        "type": "json_schema",
        "json_schema": {
            "name": "iris_game_turn",
            "strict": True,
            "schema": {
                "type": "object",
                "additionalProperties": False,
                "required": ["cell", "mood", "say"],
                "properties": {
                    "cell": cell,
                    "mood": {"type": "string", "enum": list(moods)},
                    "say": {"type": "string", "maxLength": chars},
                },
            },
        },
    }


def _line(say, chars):
    """One whole line without the format words the model sometimes adds ("action: none"); a line stopped at its length
    limit is cut back to its last finished sentence."""
    line = FORMAT_WORDS.sub("", say.strip()).split("\n")[0].strip()
    if len(say) < chars:
        return line
    end = max(line.rfind(mark) for mark in ".!?…")
    return line[: end + 1] if end > 0 else line


def read_reply(reply, cells, moods, chars=LINE_CHARS):
    """The model's turn, kept to a free cell (0-based) and a known mood; None where it gave neither."""
    cell = reply.get("cell")
    mood = reply.get("mood")
    say = reply.get("say")
    return {
        "cell": cell - 1 if isinstance(cell, int) and cell - 1 in cells else None,
        "mood": mood if mood in moods else "neutral",
        "say": _line(say, chars) if isinstance(say, str) else "",
    }
