# Iris wire protocol

The browser talks to Iris's server over four HTTP endpoints under one base path (`/api/assistant` by default). All
bodies are JSON. A failing model answers `503 {"error": "<message for people>"}`; the message is shown in her bubble.

## `GET {base}` → `{"available": bool}`

Whether a model is configured. Render `<Iris />` only when it is.

## `POST {base}/open` → `202`

Iris calls it when her chat opens. The server may have the model server load its model meanwhile, but only for free:
the standalone server calls `model.prepare()`, which spends no tokens and does nothing for a server that can't load
a model that way. A custom transport may leave `open` out.

## `POST {base}/chat` → NDJSON

```json
{
  "conversation": "uuid of this chat",
  "message": { "content": "How do I export?", "images": ["data:image/jpeg;base64,…"] },
  "screen": "what the page shows now, from describeScreen()"
}
```

`message` is the new question only: the server keeps the conversation and puts its earlier turns before it. A
question may be only a screenshot; `images` are PNG or JPEG data URLs (the browser converts and scales them). The
model gets a screenshot with its question only: in later turns the server replaces it with a `[screenshot]` mark.

The response is `application/x-ndjson`, one event per line, as the model writes:

```json
{"kind": "action", "action": "tic-tac-toe"}
{"kind": "step", "index": 0, "highlight": "more", "mood": "happy"}
{"kind": "text", "index": 0, "text": "Open "}
{"kind": "text", "index": 0, "text": "the More menu."}
{"kind": "step", "index": 1, "highlight": null, "mood": "neutral"}
```

- `action` comes at most once, before the steps: `sleep`, `tic-tac-toe` or `catch-mouse`. No action — an ordinary
  answer.
- `step` opens step `index`: the target to point at (or `null`) and her mood — `neutral`, `happy`, `excited`, `love`,
  `shy`, `curious`, `thinking`, `surprised` or `sad`. Steps come in order.
- `text` adds to step `index`'s line.

## `POST {base}/game` → `{"cell": int | null, "mood": str, "say": str}`

Iris's turn in a game. The browser keeps the rules and sends the facts:

```json
{
  "game": "tic-tac-toe",
  "event": "turn",
  "board": ["x", null, null, null, "o", null, null, null, "x"],
  "last": 8,
  "win": [],
  "block": [2],
  "userWins": 0,
  "irisWins": 1,
  "said": ["her last few lines, so she doesn't repeat them"],
  "conversation": "uuid of the chat the game started in"
}
```

`event` is `start`, `turn`, `user-won`, `draw` or `end` for tic-tac-toe and `caught` or `end` for catch-the-mouse
(with `catches`). Cells are 0–8. `cell` in the reply is her move — a free cell — when the event asks for one; the
browser plays its own move when it's `null`. An empty `say` means she has nothing to add and the browser picks a line.
