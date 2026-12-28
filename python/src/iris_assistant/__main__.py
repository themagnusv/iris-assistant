"""`iris-assistant config.toml`: serves Iris for the app the config describes (see examples/iris.toml)."""

import argparse
import os
import tomllib
from pathlib import Path

from .assistant import Assistant
from .guide import guide_text
from .model import OpenAIModel
from .persona import Persona


def load(path):
    path = Path(path)
    config = tomllib.loads(path.read_text(encoding="utf-8"))
    persona = dict(config["persona"])
    knowledge = persona.pop("knowledge", None)
    if knowledge:
        source = path.parent / knowledge
        text = source.read_text(encoding="utf-8")
        persona["knowledge"] = guide_text(text) if source.suffix in (".html", ".htm") else text
    for key in ("menus", "rules", "games"):
        if key in persona:
            persona[key] = tuple(persona[key])
    persona = Persona(targets=config["targets"], **persona)
    model = dict(config.get("model", {}))
    key = os.getenv(model.pop("key_env", "IRIS_LLM_KEY"))
    model = OpenAIModel(
        model.pop("url", None) or os.getenv("IRIS_LLM_URL"),
        key=key,
        locale=persona.locale,
        name=persona.name,
        **model,
    )
    server = config.get("server", {})
    assistant = Assistant(model, persona, server.get("history", 10), server.get("answer_tokens", 800))
    return assistant, server


def main():
    parser = argparse.ArgumentParser(prog="iris-assistant", description="Serve Iris for one app.")
    parser.add_argument("config", help="TOML file with [persona], [targets], [model] and [server]")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    arguments = parser.parse_args()
    import uvicorn

    from .server import create_app

    assistant, server = load(arguments.config)
    app = create_app(assistant, server.get("prefix", "/api/assistant"), server.get("origins", ()))
    uvicorn.run(app, host=arguments.host, port=arguments.port)


if __name__ == "__main__":
    main()
