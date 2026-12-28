# Contributing to Iris

Issues, ideas and pull requests are welcome.

## Before you open a pull request

- **Sign the CLA.** On your first pull request a bot asks you to accept the [Contributor License Agreement](CLA.md) with
  one comment. It keeps one owner for the code, so Iris can be offered under a commercial license alongside the AGPL.
  You keep the copyright to your work.
- **Open an issue first** for anything bigger than a fix, so we agree on the approach before you write it.
- **Keep it small.** One change per pull request.

## Develop

```sh
# Python: persona, prompt, streaming steps, server
cd python
uv venv && uv pip install -e '.[dev,server]'
.venv/bin/pytest && .venv/bin/ruff check . && .venv/bin/ruff format --check .

# JavaScript: the character and the React component
cd js
npm install
npm run check

# Try it end to end: the demo app against the standalone server
iris-assistant examples/iris.toml        # needs a model server, see examples/iris.toml
cd examples/demo && npm install && npm run dev
```

## Style

- Names and messages say what something is for, in plain words.
- Tests describe behaviour: `test_a_game_the_app_turned_off_is_never_started`.
- Prompt changes are tested on a real small model (Gemma 3 12B, Qwen 3 8B), not only on the fakes in the test suite.
  Say which one in the pull request.
- New interface text goes into every locale: `python/src/iris_assistant/locales/` and `js/src/react/strings.ts`.
