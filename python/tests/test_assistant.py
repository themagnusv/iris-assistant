import httpx
import pytest
from conftest import TARGETS, TOUR, FakeModel, ask, assistant, replay, stream, unconfigured

from iris_assistant import Assistant, AssistantUnavailable, OpenAIModel
from iris_assistant.games import CATCH_LINE_CHARS


def test_reply_streams_as_steps_each_highlight_before_its_text(model):
    events = ask(assistant(model))
    assert replay(events) == TOUR
    kinds = [(event["kind"], event.get("index")) for event in events]
    assert kinds.index(("step", 1)) > kinds.index(("text", 0))
    assert len([kind for kind in kinds if kind == ("text", 1)]) > 1


@pytest.mark.parametrize("action", ["sleep", "tic-tac-toe", "catch-mouse"])
def test_action_is_reported_once_whole_and_before_the_steps(action):
    reply = {"action": action, "steps": [{"highlight": None, "mood": "excited", "say": "Граймо!"}]}
    events = ask(assistant(FakeModel(stream(reply, size=2))))
    assert events[0] == {"kind": "action", "action": action}
    assert replay(events) == reply


def test_a_game_the_app_turned_off_is_never_started():
    reply = {"action": "catch-mouse", "steps": [{"highlight": None, "mood": "excited", "say": "Граймо!"}]}
    events = ask(assistant(FakeModel(stream(reply)), persona_options={"games": ("tic-tac-toe",)}))
    assert replay(events)["action"] == "none"


def test_unknown_highlight_and_broken_json_never_reach_the_browser():
    invented = {"action": "dance", "steps": [{"highlight": "magic-button", "mood": "furious", "say": "Ось."}]}
    assert replay(ask(assistant(FakeModel(stream(invented))))) == {
        "action": "none",
        "steps": [{"highlight": None, "mood": "neutral", "say": "Ось."}],
    }
    garbage = stream({"action": "none", "steps": []})
    garbage = httpx.Response(200, text=garbage.text.replace('"steps', '"st}eps'), headers=garbage.headers)
    assert ask(assistant(FakeModel(garbage))) == []


def test_request_carries_guide_targets_schema_and_recent_history(model):
    history = [{"role": "user" if i % 2 == 0 else "assistant", "content": f"m{i}"} for i in range(5)]
    list(assistant(model, history=3).answer(history))
    url, body = model.requests[0]
    assert url == "http://llm.test/v1/chat/completions"
    assert body["model"] == "gemma" and body["stream"] is True and body["reasoning_effort"] == "none"
    system = body["messages"][0]["content"]
    assert system.endswith("GUIDE") and all(f"- {key}:" in system for key in TARGETS)
    step = body["response_format"]["json_schema"]["schema"]["properties"]["steps"]["items"]
    assert step["properties"]["highlight"]["anyOf"][0]["enum"] == list(TARGETS)
    assert [message["content"] for message in body["messages"][1:]] == ["m2", "m3", "m4"]


def test_the_screen_goes_with_the_question_only(model):
    asked = [{"role": "user", "content": "що далі?"}]
    earlier = [{"role": "user", "content": "привіт"}, {"role": "assistant", "content": "о"}]
    list(assistant(model).answer([*earlier, *asked], "Крок 2 з 6"))
    _, body = model.requests[0]
    assert [message["content"] for message in body["messages"][1:]] == [
        "привіт",
        "о",
        "[На екрані зараз: Крок 2 з 6]\nщо далі?",
    ]
    assert asked == [{"role": "user", "content": "що далі?"}]


def test_screenshot_goes_to_the_model_as_an_image_part_before_the_question(model):
    shot = "data:image/png;base64,iVBORw0KGgo="
    asked = [
        {"role": "user", "content": "Де це?"},
        {"role": "assistant", "content": "Ось."},
        {"role": "user", "content": "А тут?", "images": [shot]},
        {"role": "user", "content": "", "images": [shot]},
    ]
    list(assistant(model).answer(asked))
    sent = model.requests[0][1]["messages"][1:]
    assert sent[0] == {"role": "user", "content": "Де це?"}
    assert sent[2]["content"] == [{"type": "image_url", "image_url": {"url": shot}}, {"type": "text", "text": "А тут?"}]
    assert sent[3]["content"] == [{"type": "image_url", "image_url": {"url": shot}}]


def test_empty_reasoning_effort_leaves_the_server_default(model):
    ask(assistant(model, reasoning=""))
    assert "reasoning_effort" not in model.requests[0][1]


def test_unconfigured_or_failing_model_is_unavailable():
    with pytest.raises(AssistantUnavailable, match="Iris isn't set up"):
        unconfigured().answer([{"role": "user", "content": "?"}])
    with pytest.raises(AssistantUnavailable):
        assistant(FakeModel(httpx.Response(500))).answer([{"role": "user", "content": "?"}])


def test_prepare_loads_a_llama_cpp_model_without_a_token_and_never_raises():
    model = FakeModel(httpx.Response(200, json={"tokens": []}))
    OpenAIModel("http://llm.test/v1/", server="llama.cpp", transport=httpx.MockTransport(model)).prepare()
    assert model.requests == [("http://llm.test/tokenize", {"content": ""})]
    OpenAIModel(
        "http://llm.test/v1", server="llama.cpp", transport=httpx.MockTransport(FakeModel(httpx.Response(503)))
    ).prepare()
    OpenAIModel(None, server="llama.cpp").prepare()


def test_prepare_leaves_any_other_server_alone(model):
    OpenAIModel("http://llm.test/v1", transport=httpx.MockTransport(model)).prepare()
    assert model.requests == []
    with pytest.raises(ValueError, match="Unknown model server"):
        OpenAIModel("http://llm.test/v1", server="vllm")


BOARD = ["x", None, None, None, "o", None, None, None, "x"]


def test_game_turn_asks_for_a_free_cell_with_hints_after_the_chat_and_maps_it_back():
    model = FakeModel(stream({"cell": 3, "mood": "excited", "say": "  Ось так! action: none"}))
    turn = {"game": "tic-tac-toe", "event": "turn", "board": BOARD, "last": 8, "block": [2], "said": ["Хм…"]}
    history = [{"role": "user", "content": "Зіграймо"}, {"role": "assistant", "content": "Граймо!"}]
    assert assistant(model).play({**turn, "messages": history}) == {"cell": 2, "mood": "excited", "say": "Ось так!"}
    body = model.requests[0][1]
    assert body["messages"][0]["content"].endswith("GUIDE")
    assert [message["content"] for message in body["messages"][1:3]] == ["Зіграймо", "Граймо!"]
    situation = body["messages"][-1]["content"]
    assert situation.startswith("[Гра «Хрестики-нулики»]") and "клітинку 9" in situation
    assert "Якщо не зайняти клітинку 3" in situation and "Хм…" in situation
    cell = body["response_format"]["json_schema"]["schema"]["properties"]["cell"]
    assert cell == {"type": "integer", "enum": [2, 3, 4, 6, 7, 8]}


def test_game_turn_speaks_the_personas_language():
    model = FakeModel(stream({"cell": 3, "mood": "happy", "say": "There!"}))
    assistant(model, persona_options={"locale": "en"}).play({"game": "tic-tac-toe", "event": "start", "board": BOARD})
    situation = model.requests[0][1]["messages"][-1]["content"]
    assert situation.startswith("[Game “Tic-tac-toe”]") and "this time you start" in situation


def test_game_turn_without_a_move_wants_no_cell_and_drops_an_invented_one():
    model = FakeModel(stream({"cell": 1, "mood": "furious", "say": "Спіймала!\n\naction: none"}))
    reply = assistant(model).play({"game": "catch-mouse", "event": "caught", "catches": 3})
    assert reply == {"cell": None, "mood": "neutral", "say": "Спіймала!"}
    assert "3-й раз" in model.requests[0][1]["messages"][-1]["content"]
    properties = model.requests[0][1]["response_format"]["json_schema"]["schema"]["properties"]
    assert properties["cell"] == {"type": "null"} and properties["say"]["maxLength"] == CATCH_LINE_CHARS


def test_game_line_cut_at_the_length_limit_ends_at_its_last_sentence():
    rambling = "Спіймала! " + "Ой, яка швидка мишко " * 10
    model = FakeModel(stream({"cell": None, "mood": "happy", "say": rambling[:CATCH_LINE_CHARS]}))
    assert assistant(model).play({"game": "catch-mouse", "event": "caught", "catches": 1})["say"] == "Спіймала!"


def test_a_game_reply_that_isnt_json_is_her_failed_move():
    broken = FakeModel(httpx.Response(200, text="data: [DONE]\n\n", headers={"content-type": "text/event-stream"}))
    with pytest.raises(AssistantUnavailable, match="Iris не змогла походити"):
        assistant(broken).play({"game": "tic-tac-toe", "event": "turn", "board": BOARD})


def test_an_unconfigured_model_speaks_its_locale():
    with pytest.raises(AssistantUnavailable, match="Iris не налаштована"):
        Assistant(OpenAIModel(None, locale="uk"), unconfigured().persona).answer([{"role": "user", "content": "?"}])
