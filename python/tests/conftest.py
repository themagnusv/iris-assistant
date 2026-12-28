import json

import httpx
import pytest

from iris_assistant import Assistant, OpenAIModel, Persona

TARGETS = {"search": "the search field", "more": "the More menu", "export": "Export in the More menu"}
TOUR = {
    "action": "none",
    "steps": [
        {"highlight": "search", "mood": "neutral", "say": "Знайди нотатку."},
        {"highlight": "more", "mood": "neutral", "say": "Тут «Ще» → «Експорт»."},
        {"highlight": None, "mood": "happy", "say": "Готово!"},
    ],
}


def stream(reply, size=7):
    """The model's reply JSON cut into small SSE content pieces, as a model streams it."""
    text = json.dumps(reply, ensure_ascii=False)
    pieces = [text[start : start + size] for start in range(0, len(text), size)]
    chunks = [{"choices": [{"delta": {"role": "assistant"}}]}]
    chunks += [{"choices": [{"delta": {"content": piece}}]} for piece in pieces]
    chunks.append({"choices": [], "usage": {"completion_tokens": len(pieces)}})
    body = "".join(f"data: {json.dumps(chunk)}\n\n" for chunk in chunks) + "data: [DONE]\n\n"
    return httpx.Response(200, text=body, headers={"content-type": "text/event-stream"})


class FakeModel:
    def __init__(self, response=None):
        self.response = response or stream(TOUR)
        self.requests = []

    def __call__(self, request):
        self.requests.append((str(request.url), json.loads(request.content)))
        return self.response


def persona(**options):
    return Persona(**{"app": "Shop", "targets": TARGETS, "knowledge": "GUIDE", "locale": "uk", **options})


def assistant(model, reasoning="none", persona_options=None, **options):
    server = OpenAIModel("http://llm.test/v1/", "gemma", reasoning=reasoning, transport=httpx.MockTransport(model))
    return Assistant(server, persona(**(persona_options or {})), **options)


def replay(events):
    """Steps as the browser rebuilds them from events."""
    steps, action = [], "none"
    for event in events:
        if event["kind"] == "action":
            action = event["action"]
        elif event["kind"] == "step":
            assert event["index"] == len(steps)
            steps.append({"highlight": event["highlight"], "mood": event["mood"], "say": ""})
        else:
            steps[event["index"]]["say"] += event["text"]
    return {"action": action, "steps": steps}


def ask(service, question="?"):
    return list(service.answer([{"role": "user", "content": question}]))


@pytest.fixture
def model():
    return FakeModel()


def unconfigured():
    return Assistant(OpenAIModel(None), persona())
