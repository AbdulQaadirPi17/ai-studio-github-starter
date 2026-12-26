import type { ChatMessage } from '../types';

export interface StatusResponse {
  configured: boolean;
  model: string;
}

export class ApiClientError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
  }
}

export async function fetchServerStatus(signal?: AbortSignal): Promise<StatusResponse> {
  const response = await fetch('/api/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new ApiClientError(
      'STATUS_FAILED',
      'Unable to reach the local server status endpoint. Confirm the server is running.',
    );
  }

  const data = (await response.json()) as Partial<StatusResponse>;
  return {
    configured: Boolean(data.configured),
    model: typeof data.model === 'string' ? data.model : 'gemini-helium',
  };
}

interface StreamChatOptions {
  messages: Array<Pick<ChatMessage, 'role' | 'text'>>;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export async function streamChatCompletion({
  messages,
  signal,
  onDelta,
}: StreamChatOptions): Promise<void> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!response.ok) {
    let code = 'REQUEST_FAILED';
    let message = `Request failed with status ${response.status}. Check server logs and try again.`;
    try {
      const payload = (await response.json()) as { code?: unknown; error?: unknown };
      if (typeof payload.code === 'string') code = payload.code;
      if (typeof payload.error === 'string' && payload.error.trim()) {
        message = payload.error;
      }
    } catch {
      // Response body was not JSON; retain default message.
    }
    throw new ApiClientError(code, message);
  }

  if (!response.body) {
    throw new ApiClientError(
      'EMPTY_RESPONSE',
      'The server returned an empty response stream. Please try again.',
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDone = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const line = rawEvent
        .split('\n')
        .find((entry) => entry.startsWith('data:'));
      if (!line) continue;

      const jsonText = line.slice(5).trim();
      if (!jsonText) continue;

      let parsed: { type?: string; text?: string; code?: string; error?: string };
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        continue;
      }

      if (parsed.type === 'delta' && typeof parsed.text === 'string') {
        onDelta(parsed.text);
      } else if (parsed.type === 'error') {
        throw new ApiClientError(
          parsed.code || 'STREAM_ERROR',
          parsed.error || 'An error occurred while generating the response.',
        );
      } else if (parsed.type === 'done') {
        receivedDone = true;
      }
    }
  }

  if (!receivedDone && buffer.trim()) {
    const trailingLine = buffer
      .split('\n')
      .find((entry) => entry.startsWith('data:'));
    if (trailingLine) {
      try {
        const parsed = JSON.parse(trailingLine.slice(5).trim()) as {
          type?: string;
          text?: string;
          code?: string;
          error?: string;
        };
        if (parsed.type === 'delta' && typeof parsed.text === 'string') {
          onDelta(parsed.text);
        } else if (parsed.type === 'error') {
          throw new ApiClientError(
            parsed.code || 'STREAM_ERROR',
            parsed.error || 'An error occurred while generating the response.',
          );
        }
      } catch (err) {
        if (err instanceof ApiClientError) throw err;
      }
    }
  }
}
