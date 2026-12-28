"""Iris's conversations: each question and her reply, kept so the next question goes to the model after them."""

import threading


def recorded(events, save):
    """Passes the reply's events on while collecting the steps; `save(steps, action, error)` gets them at the end."""
    steps, action, error = [], None, None
    try:
        for event in events:
            if event["kind"] == "step":
                steps.append({"highlight": event["highlight"], "mood": event["mood"], "say": ""})
            elif event["kind"] == "text" and event["index"] < len(steps):
                steps[event["index"]]["say"] += event["text"]
            elif event["kind"] == "action":
                action = event["action"]
            yield event
    except Exception as failure:
        error = str(failure)[:300] or type(failure).__name__
        raise
    finally:
        save(steps, action, error)


def turn_messages(question, screenshots, steps, mark):
    """An earlier turn as the model gets it again: the question, with `mark` for the screenshots it no longer sees,
    and what Iris said. Nothing for a turn she didn't answer."""
    said = " ".join(line for step in steps if (line := step["say"].strip()))
    if not said:
        return []
    asked = f"{question} {mark}".strip() if screenshots else question
    return [{"role": "user", "content": asked}, {"role": "assistant", "content": said}]


class MemoryLog:
    """Conversations kept in this process, as the standalone server keeps them by default: each one's last `history`
    messages, as many as the model gets. An app that keeps conversations itself gives the server its own log with
    the same two methods."""

    def __init__(self, mark, history=10):
        self.mark = mark
        self.history = history
        self._conversations = {}
        self._lock = threading.Lock()

    def messages(self, conversation):
        with self._lock:
            return list(self._conversations.get(conversation, ()))

    def save(self, conversation, question, screenshots, steps, action, error):
        with self._lock:
            kept = self._conversations.setdefault(conversation, [])
            kept += turn_messages(question, screenshots, steps, self.mark)
            del kept[: max(0, len(kept) - self.history)]
