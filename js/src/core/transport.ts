import type { ChatRequest, GameReply, GameRequest, Transport } from './types';

async function failure(response: Response) {
  const fallback = new Error(response.statusText || `HTTP ${response.status}`);
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === 'string' ? new Error(body.error) : fallback;
  } catch {
    return fallback;
  }
}

export function httpTransport(base = '/api/assistant', init: RequestInit = {}): Transport {
  const post = async (path: string, body?: unknown, signal?: AbortSignal) => {
    const response = await fetch(base + path, {
      ...init,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...init.headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    if (!response.ok) throw await failure(response);
    return response;
  };
  return {
    warmUp: () => post('/warm-up'),
    async chat(request: ChatRequest, signal: AbortSignal) {
      const response = await post('/chat', request, signal);
      if (!response.body) throw new Error('Empty response');
      return response.body;
    },
    async game(request: GameRequest) {
      return (await (await post('/game', request)).json()) as GameReply;
    },
  };
}

export async function available(base = '/api/assistant', init: RequestInit = {}) {
  const response = await fetch(base, init);
  return response.ok && ((await response.json()) as { available?: boolean }).available === true;
}
