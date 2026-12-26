/**
 * Server-side Gemini API helper.
 *
 * Reads GEMINI_API_KEY exclusively from process.env so credentials are
 * never bundled into client-side code or returned to the browser.
 */
import { GoogleGenAI } from '@google/genai';

export const DEFAULT_MODEL = 'gemini-helium';

export const DEFAULT_SYSTEM_INSTRUCTION =
  'You are a helpful, clear, and concise software engineering assistant inside the AI Studio GitHub Starter app. Give practical, accurate answers with clean Markdown formatting when helpful.';

export type ChatRole = 'user' | 'assistant';

export interface IncomingChatMessage {
  role: ChatRole;
  text: string;
}

export type ChatErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'RATE_LIMITED'
  | 'MODEL_NOT_FOUND'
  | 'BAD_REQUEST'
  | 'UPSTREAM_ERROR';

export interface FormattedApiError {
  status: number;
  code: ChatErrorCode;
  message: string;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured.');
    err.name = 'MissingApiKeyError';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function buildInteractionInput(messages: IncomingChatMessage[]) {
  if (messages.length === 1 && messages[0].role === 'user') {
    return messages[0].text;
  }

  return messages.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.text }],
  }));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  if (typeof candidate.response?.status === 'number') return candidate.response.status;
  return undefined;
}

export function formatGeminiError(error: unknown): FormattedApiError {
  if (error instanceof Error && error.name === 'MissingApiKeyError') {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message:
        'GEMINI_API_KEY is not set on the server. Add it to your local .env file (or Settings > Secrets in AI Studio) and restart the server.',
    };
  }

  const statusCode = extractStatusCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const upper = rawMessage.toUpperCase();

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('INVALID API KEY')
  ) {
    return {
      status: statusCode === 403 ? 403 : 400,
      code: 'INVALID_API_KEY',
      message:
        'The Gemini API rejected the configured key. Verify GEMINI_API_KEY in your local .env file or in AI Studio under Settings > Secrets.',
    };
  }

  if (statusCode === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('RATE LIMIT')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'The Gemini API rate limit or quota has been reached. Wait a moment and try again, or check quota and billing settings for your API key.',
    };
  }

  if (statusCode === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `The configured model "${DEFAULT_MODEL}" was not found. Confirm the model name in server/gemini.ts is available for your API key.`,
    };
  }

  if (statusCode === 400 || upper.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'BAD_REQUEST',
      message: 'The request could not be processed by the Gemini API. Try shortening the message or starting a new conversation.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message:
      'Unable to reach the Gemini API right now. Check your network connection and server logs, then try again.',
  };
}

function isRetryableError(error: unknown): boolean {
  const status = extractStatusCode(error);
  if (status === 429 || (status !== undefined && status >= 500 && status <= 504)) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toUpperCase() : '';
  return msg.includes('ECONNRESET') || msg.includes('ETIMEDOUT') || msg.includes('FETCH FAILED');
}

/**
 * Opens a streaming Gemini interaction with bounded exponential backoff
 * if opening the stream encounters a transient network or 5xx error.
 */
export async function createChatStream(
  messages: IncomingChatMessage[],
  systemInstruction = DEFAULT_SYSTEM_INSTRUCTION,
) {
  const ai = getGeminiClient();
  const input = buildInteractionInput(messages);
  const maxAttempts = 2;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.interactions.create({
        model: DEFAULT_MODEL,
        input,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isRetryableError(error)) {
        await sleep(350 * attempt);
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}
