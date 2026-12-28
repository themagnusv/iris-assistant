# iris-assistant

The brain of [Iris](https://github.com/themagnusv/iris-assistant), a little cat who lives in your web app and shows
people how to use it: her persona, the prompt, replies streamed as steps (what to point at, her mood, what to say) and
a standalone server. The character herself is the `iris-assistant` npm package.

```sh
pip install iris-assistant            # to use it inside your Python backend
pip install 'iris-assistant[server]'  # to run her as a server: iris-assistant iris.toml
```

```python
from iris_assistant import Assistant, OpenAIModel, Persona

persona = Persona(
    app="Notes",
    targets={"new-note": "the “New note” button at the top of the sidebar"},
    knowledge=open("guide.md").read(),
)
assistant = Assistant(OpenAIModel("http://localhost:1234/v1"), persona)

for event in assistant.answer([{"role": "user", "content": "How do I start a note?"}]):
    ...  # send each event to the browser as one NDJSON line
```

Any OpenAI-compatible model server works: LM Studio, Ollama, llama.cpp, vLLM or a hosted API.

AGPL-3.0, with a commercial license available: contact@velikiy.dev.
