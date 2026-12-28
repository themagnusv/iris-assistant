import pytest
from conftest import persona


def test_the_prompt_is_iris_rules_then_the_apps_then_targets_and_guide():
    text = persona(about="застосунку для нотаток", rules=("Говори простими словами.",)).instructions()
    assert text.startswith("Ти — Iris, сіра кішечка-помічниця всередині Shop, застосунку для нотаток.\n")
    rules = text.split("\n\nЕлементи інтерфейсу")[0]
    assert rules.index("Говори простими словами.") > rules.index("Кнопки й написи")
    assert rules.endswith("- Тон дружній, але без зайвих вигуків.")
    assert "- search: the search field" in text and text.endswith("Посібник:\nGUIDE")


def test_menus_get_their_rule_only_when_the_app_has_them():
    assert "пункт усередині меню" not in persona().instructions()
    assert "пункт усередині меню («Ще», «Вигляд»)" in persona(menus=("Ще", "Вигляд")).instructions()


def test_games_shape_the_action_rule_and_schema():
    both = persona()
    assert "запропонуй обидві" in both.instructions() and both.actions == (
        "none",
        "sleep",
        "tic-tac-toe",
        "catch-mouse",
    )
    none = persona(games=())
    text = none.instructions()
    assert "Ігор ти не вмієш" in text and "[Гра" not in text and "Спирайся лише на посібник" in text
    assert none.reply_format()["json_schema"]["schema"]["properties"]["action"]["enum"] == ["none", "sleep"]


def test_english_persona():
    text = persona(locale="en", name="Mila", about="an invoicing app").instructions()
    assert text.startswith("You are Mila, a little grey cat who helps people inside Shop, an invoicing app.")
    assert "offer both" in text and text.endswith("Guide:\nGUIDE")


@pytest.mark.parametrize("options", [{"locale": "xx"}, {"games": ("chess",)}])
def test_unknown_locale_or_game_is_refused(options):
    with pytest.raises(ValueError):
        persona(**options)
