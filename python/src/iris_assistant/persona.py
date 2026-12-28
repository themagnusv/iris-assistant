"""Who Iris is inside an app: its name, what she may point at, the guide she answers from and its own rules."""

from collections.abc import Mapping
from dataclasses import dataclass, field

from .games import GAMES
from .locales import LOCALES

# Iris's face for a step, chosen by the model with the text.
MOODS = ("neutral", "happy", "excited", "love", "shy", "curious", "thinking", "surprised", "sad")


@dataclass(frozen=True)
class Persona:
    # The app's name as people know it.
    app: str
    # What Iris may point at: each key is a target an element registers in the frontend; the description tells the
    # model where it is and what it does.
    targets: Mapping[str, str]
    # The guide she answers from, as plain text.
    knowledge: str = ""
    # What the app is, after its name: "Notes, a tiny note-taking app".
    about: str = ""
    name: str = "Iris"
    locale: str = "en"
    # Menus whose items are targets: Iris highlights the item and the frontend opens its menu.
    menus: tuple[str, ...] = ()
    # The app's own rules, after Iris's.
    rules: tuple[str, ...] = ()
    games: tuple[str, ...] = field(default=GAMES)

    def __post_init__(self):
        if self.locale not in LOCALES:
            raise ValueError(f"Unknown locale {self.locale!r}; known: {', '.join(LOCALES)}")
        unknown = set(self.games) - set(GAMES)
        if unknown:
            raise ValueError(f"Unknown games {sorted(unknown)}; known: {', '.join(GAMES)}")

    @property
    def language(self):
        return LOCALES[self.locale]

    @property
    def actions(self):
        """What Iris does once the reply is told: nothing, go to sleep or start a game with the user."""
        return ("none", "sleep", *self.games)

    def instructions(self):
        """The system prompt: Iris's rules, the app's, the targets and the guide."""
        language = self.language
        rules = [*language.rules(self), *self.rules, language.TONE]
        targets = "\n".join(f"- {key}: {text}" for key, text in self.targets.items())
        return (
            f"{language.intro(self.name, self.app, self.about)}\n"
            + "\n".join(f"- {rule}" for rule in rules)
            + f"\n\n{language.TARGETS}\n{targets}\n\n{language.KNOWLEDGE}\n{self.knowledge}"
        )

    def reply_format(self):
        """Replies are schema-constrained JSON — an action and steps of (highlight, mood, say) — rather than tool
        calls: a 12B model forgets optional tool calls but always fills a required field, and the enum keeps
        highlights to real targets."""
        return {
            "type": "json_schema",
            "json_schema": {
                "name": "iris_reply",
                "strict": True,
                "schema": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["action", "steps"],
                    "properties": {
                        "action": {"type": "string", "enum": list(self.actions)},
                        "steps": {
                            "type": "array",
                            "minItems": 1,
                            "items": {
                                "type": "object",
                                "additionalProperties": False,
                                # Highlight first: the browser can move to the target while the text is still written.
                                "required": ["highlight", "mood", "say"],
                                "properties": {
                                    "highlight": {
                                        "anyOf": [{"type": "string", "enum": list(self.targets)}, {"type": "null"}]
                                    },
                                    "mood": {"type": "string", "enum": list(MOODS)},
                                    "say": {"type": "string"},
                                },
                            },
                        },
                    },
                },
            },
        }
