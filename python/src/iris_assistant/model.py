"""An OpenAI-compatible model server behind Iris: LM Studio, Ollama, llama.cpp server, vLLM or a hosted API."""

import json
import logging

import httpx

from .locales import LOCALES

logger = logging.getLogger("iris")


def _llama_cpp(model):
    # Tokenizing nothing is a task like any other: it wakes a server that sleeps (--sleep-idle-seconds) and generates
    # nothing. The route is at the server's root, beside /v1.
    root = model.url.removesuffix("/v1")
    with model._client() as client:
        client.post(root + "/tokenize", json={"content": ""}).raise_for_status()


# Model servers that can load their model without spending a token, and how.
PREPARE = {"llama.cpp": _llama_cpp}


class AssistantUnavailable(Exception):
    pass


class OpenAIModel:
    def __init__(
        self,
        url,
        model=None,
        key=None,
        reasoning="none",
        timeout=120,
        transport=None,
        locale="en",
        name="Iris",
        server=None,
    ):
        if server is not None and server not in PREPARE:
            raise ValueError(f"Unknown model server {server!r}: one of {', '.join(PREPARE)}, or none")
        self.url = url.rstrip("/") if url else None
        # Empty: the server's own model, as a llama.cpp server or a one-model LM Studio has.
        self.model = model
        self.headers = {"Authorization": "Bearer " + key} if key else {}
        # Thinking models (Gemma 4, Qwen 3) otherwise spend the answer budget reasoning; empty: the server default.
        self.reasoning = reasoning
        self.timeout = timeout
        self.transport = transport
        self.language = LOCALES[locale]
        self.name = name
        # Which model server it is, when it can load the model for free (a key of PREPARE); otherwise any.
        self.server = server

    @property
    def available(self):
        return bool(self.url)

    def stream(self, messages, system, response_format, max_tokens, temperature=0.4):
        """The answer's text as it streams; errors opening the stream surface here, before any text."""
        body = {
            "stream": True,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": response_format,
            "messages": [{"role": "system", "content": system}, *messages],
        }
        if self.model:
            body["model"] = self.model
        if self.reasoning:
            body["reasoning_effort"] = self.reasoning
        client = self._client()
        try:
            response = client.send(client.build_request("POST", self.url + "/chat/completions", json=body), stream=True)
            response.raise_for_status()
        except httpx.HTTPError as error:
            reason = self.reason(error)
            client.close()
            raise AssistantUnavailable(reason) from error
        return _text(client, response)

    def prepare(self):
        """Has the server load its model before the first question, without spending a token.

        Only servers in PREPARE can; for any other, a hosted API included, it does nothing. Failures are logged, never
        raised: the question that follows loads the model anyway.
        """
        load = PREPARE.get(self.server)
        if not load or not self.available:
            return
        try:
            load(self)
        except httpx.HTTPError as error:
            logger.warning("%s couldn't load the model: %s", self.name, error)

    def reason(self, error):
        """What people are told when the stream can't open."""
        return self.language.UNAVAILABLE.format(name=self.name)

    def request_headers(self):
        return self.headers

    def _client(self):
        if not self.available:
            raise AssistantUnavailable(self.language.UNCONFIGURED.format(name=self.name))
        return httpx.Client(timeout=self.timeout, transport=self.transport, headers=self.request_headers())


def _text(client, response):
    try:
        for line in response.iter_lines():
            if not line.startswith("data:") or line.endswith("[DONE]"):
                continue
            choices = json.loads(line[5:]).get("choices") or []
            text = choices[0].get("delta", {}).get("content") if choices else None
            if text:
                yield text
    finally:
        response.close()
        client.close()
