import pytest

from iris_assistant import MemoryLog, recorded, turn_messages
from iris_assistant.guide import guide_text


def test_a_reply_is_recorded_as_it_streams_and_a_failure_is_kept_too():
    saved = []
    events = [
        {"kind": "step", "index": 0, "highlight": "users", "mood": "curious"},
        {"kind": "text", "index": 0, "text": "Ось "},
        {"kind": "text", "index": 0, "text": "тут."},
        {"kind": "action", "action": "sleep"},
    ]
    assert list(recorded(iter(events), lambda *turn: saved.append(turn))) == events
    assert saved == [([{"highlight": "users", "mood": "curious", "say": "Ось тут."}], "sleep", None)]

    def failing():
        yield events[0]
        raise RuntimeError("Model down")

    with pytest.raises(RuntimeError):
        list(recorded(failing(), lambda *turn: saved.append(turn)))
    assert saved[-1] == ([{"highlight": "users", "mood": "curious", "say": ""}], None, "Model down")


def test_turns_come_back_as_messages_without_screenshots_and_unanswered_ones_are_left_out():
    steps = [{"highlight": None, "mood": "happy", "say": "Ось "}, {"highlight": None, "mood": "happy", "say": "тут."}]
    assert turn_messages("Де?", 1, steps, "[screenshot]") == [
        {"role": "user", "content": "Де? [screenshot]"},
        {"role": "assistant", "content": "Ось тут."},
    ]
    assert turn_messages("Де?", 0, [{"highlight": None, "mood": "sad", "say": ""}], "[screenshot]") == []


def test_the_memory_log_keeps_as_many_messages_as_the_model_gets():
    log = MemoryLog("[screenshot]", history=2)
    for question in ("One", "Two"):
        log.save("c1", question, 0, [{"highlight": None, "mood": "happy", "say": question + "!"}], None, None)
    assert log.messages("c1") == [{"role": "user", "content": "Two"}, {"role": "assistant", "content": "Two!"}]
    assert log.messages("c2") == []


def test_guide_text_keeps_headings_and_items_and_drops_styles():
    html = "<style>h1{color:red}</style><h1>1. Start</h1><p>Open   the app.</p><ul><li>One</li><li></li></ul>"
    assert guide_text(html) == "## 1. Start\nOpen the app.\n- One"
