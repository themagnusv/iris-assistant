<div align="center">

# Iris

**A little cat who lives in your web app and shows people how to use it.**

[![CI](https://github.com/themagnusv/iris-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/themagnusv/iris-assistant/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/iris-assistant.svg)](https://www.npmjs.com/package/iris-assistant)
[![PyPI](https://img.shields.io/pypi/v/iris-assistant.svg)](https://pypi.org/project/iris-assistant/)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-7c6cf2.svg)](LICENSE)
[![Commercial license](https://img.shields.io/badge/commercial-license_available-1f1d2b.svg)](#license)
![Python](https://img.shields.io/badge/python-3.11%2B-3776ab.svg?logo=python&logoColor=white)
![React](https://img.shields.io/badge/react-18%20%7C%2019-149eca.svg?logo=react&logoColor=white)
![Model](https://img.shields.io/badge/model-any_OpenAI--compatible-412991.svg)

<img src="docs/media/hero.gif" alt="Iris is asked how to export a note, flies to the More menu, opens it and lights up Export as Markdown" width="820">

[Quick start](#quick-start) · [How it works](#how-it-works) · [Docs](#docs) · [License](#license)

</div>

## Why Iris

- 👉 **Shows, doesn't tell** — every step points at a real button and opens the menu it hides in
- 📖 **Knows only your app** — answers from your guide, never invents buttons
- 🖼️ **Sees the screen** — paste a screenshot or let the page say what's on it
- 🏠 **Runs locally** — a 12B model on LM Studio, Ollama or llama.cpp is enough
- 🐱 **Alive** — blinks, purrs, dozes off, peeks from behind menus, and plays two mini-games
- 🌍 **English and Ukrainian** — a new language is one file per side

<details>
<summary>More screenshots</summary>
<br>
<table>
  <tr>
    <td><img src="docs/media/tour.webp" alt="Iris pointing at Export as Markdown in an open menu"></td>
    <td><img src="docs/media/tic-tac-toe.webp" alt="Iris playing tic-tac-toe"></td>
    <td><img src="docs/media/catch-mouse.webp" alt="Iris chasing the cursor"></td>
  </tr>
  <tr>
    <td align="center">Tours</td>
    <td align="center">Tic-tac-toe</td>
    <td align="center">Catch the mouse</td>
  </tr>
</table>
</details>

## Quick start

**1. Describe your app** — name, the elements Iris may point at, your guide ([example](examples/iris.toml)).

**2. Run the server**

```sh
pip install 'iris-assistant[server]'
iris-assistant iris.toml
```

**3. Add the cat**

```sh
npm install iris-assistant
```

```tsx
import { Iris } from 'iris-assistant';
import { assistantTarget, httpTransport } from 'iris-assistant/core';
import 'iris-assistant/style.css';

<button ref={assistantTarget('new-note')}>New note</button>
<Iris transport={httpTransport()} />
```

Try it: [examples/demo](examples/demo) is a small notes app wired this way.

## How it works

```mermaid
flowchart LR
    browser["Browser<br/>Iris component"]
    server["Your server<br/>Assistant + Persona"]
    model["Model server<br/>OpenAI-compatible"]
    browser -- "question" --> server
    server -- "prompt + JSON schema" --> model
    model -- "streamed JSON" --> server
    server -- "steps, as they arrive" --> browser
```

The model answers in schema-constrained JSON — steps of *what to highlight, mood, what to say* — so even a small model
can't point at a button that doesn't exist. Each step reaches the browser as soon as its highlight is known.

| Package | What it is |
| --- | --- |
| `iris-assistant` (npm) | The character: React component, plus a framework-free `/core` |
| `iris-assistant` (PyPI) | The brain: persona, prompt, streaming steps, standalone server |
| [`docs/protocol.md`](docs/protocol.md) | The wire protocol, for a backend in any language |

## Docs

<details>
<summary><b>Use it inside a Python backend</b></summary>

```python
from iris_assistant import Assistant, OpenAIModel, Persona

persona = Persona(
    app="Notes",
    targets={"new-note": "the “New note” button at the top of the sidebar"},
    knowledge=open("guide.md").read(),
    menus=("More",),
)
assistant = Assistant(OpenAIModel("http://localhost:1234/v1"), persona)

for event in assistant.answer([{"role": "user", "content": "How do I export a note?"}]):
    ...  # send each event as one NDJSON line
```

- `guide_text(html)` turns an HTML guide into the text she reads.
- `assistant.play(turn)` answers a game turn.
- `OpenAIModel(url, server="llama.cpp")` can load the model when the chat opens, without spending a token: a llama.cpp
  server started with `--sleep-idle-seconds` frees memory when idle and is ready again by the first question.
  `model.prepare()` does it; for any other server it does nothing.
- The browser sends only the new question with its conversation's id; you keep the conversation. `recorded(events,
  save)` hands you the finished steps, and `turn_messages(...)` turns a kept turn back into the messages that go
  before the next question. `create_app(assistant, log=...)` takes any log with `messages(conversation)` and
  `save(...)`; the default `MemoryLog` keeps them in memory.
- Subclass `OpenAIModel` to add headers (`request_headers`) or word errors your way (`reason`).

</details>

<details>
<summary><b>React props</b></summary>

| Prop | What it does |
| --- | --- |
| `transport` | `httpTransport(base, init)` or your own `{ chat, game, open? }` |
| `name` | Her name in the interface, `Iris` by default |
| `strings` | `en` (default), `uk` or your own |
| `go` | Navigates to a target's page before she points at it; return `false` if unreachable |
| `menuOf` | The menu a target lives in — Iris opens it first |
| `failure` | Shown under an error, e.g. how to turn the model on |
| `icons` | Your own close, image, send, back and forward icons |
| `size` | Her size awake, 88 px by default |
| `conversation` | The conversation she talks in, when your app keeps several; her own by default |
| `onReply` | Called with each finished reply, e.g. to refresh your conversation list |
| `onOpen` / `onClose` | Called when her chat opens and closes |

`<IrisFace />` on its own draws her face, still — for chat avatars and the like.

</details>

<details>
<summary><b>Marking the page</b></summary>

| From `iris-assistant/core` | |
| --- | --- |
| `assistantTarget(key)` | Ref callback: an element she can point at |
| `assistantMenu(key)(setOpen)` | Lets her open and close a menu |
| `assistantCover(element)` | Something she hides behind while asleep |
| `describeScreen(key, text)` | What the page shows now; goes with the next question |
| `perform({ steps, action })` | She acts out a reply again, e.g. from your own chat history |

Type your keys once and every call is checked:

```ts
declare module 'iris-assistant/core' {
  interface Register {
    target: 'new-note' | 'search' | 'more' | 'export';
  }
}
```

</details>

<details>
<summary><b>Theming</b></summary>

Map the `--iris-*` properties to your design tokens:

```css
:root {
  --iris-accent: var(--brand);
  --iris-surface: var(--card);
  --iris-text: var(--text);
}
```

Also: `--iris-border`, `--iris-muted`, `--iris-soft`, `--iris-primary`, `--iris-primary-ink`, `--iris-shadow`,
`--iris-radius`, `--iris-radius-sm`, `--iris-font`, `--iris-font-small`, `--iris-font-large`, `--iris-orb-*`. While
she's awake the page gets `--iris-clearance` — the space she takes in the corner.

</details>

<details>
<summary><b>Development</b></summary>

```sh
cd python && uv venv && uv pip install -e '.[dev,server]' && .venv/bin/pytest
cd js && npm install && npm run check
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

</details>

## License

[AGPL-3.0](LICENSE) — free for internal tools, personal and open-source projects. Shipping Iris in an app used by
people outside your organisation means offering that app's source under the AGPL too.

Need it without those terms? A **commercial license** is available — [contact@velikiy.dev](mailto:contact@velikiy.dev).
