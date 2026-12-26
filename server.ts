/**
 * Express server entry point for AI Studio GitHub Starter.
 *
 * Serves:
 * - GET  /api/status  Safe environment readiness check (never exposes secrets)
 * - POST /api/chat    Streaming Server-Sent Events proxy to Gemini API
 * - Frontend SPA      Vite middleware in dev, static dist/ in production
 */
import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MODEL,
  createChatStream,
  formatGeminiError,
  isGeminiConfigured,
  type IncomingChatMessage,
} from './server/gemini.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 16000;

function validateMessages(raw: unknown): IncomingChatMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return null;
  }

  const parsed: IncomingChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const record = item as { role?: unknown; text?: unknown };
    if (record.role !== 'user' && record.role !== 'assistant') return null;
    if (typeof record.text !== 'string') return null;
    const trimmed = record.text.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return null;
    parsed.push({ role: record.role, text: trimmed });
  }

  if (parsed[parsed.length - 1].role !== 'user') {
    return null;
  }

  return parsed;
}

function sendSseEvent(res: express.Response, payload: Record<string, unknown>) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/status', (_req, res) => {
    res.json({
      configured: isGeminiConfigured(),
      model: DEFAULT_MODEL,
    });
  });

  app.post('/api/chat', async (req, res) => {
    if (!isGeminiConfigured()) {
      const err = formatGeminiError(Object.assign(new Error('Missing key'), { name: 'MissingApiKeyError' }));
      res.status(err.status).json({
        code: err.code,
        error: err.message,
      });
      return;
    }

    const messages = validateMessages(req.body?.messages);
    if (!messages) {
      res.status(400).json({
        code: 'BAD_REQUEST',
        error: 'Provide between 1 and 40 non-empty chat messages ending with a user message.',
      });
      return;
    }

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    let stream: Awaited<ReturnType<typeof createChatStream>>;
    try {
      stream = await createChatStream(messages);
    } catch (error) {
      console.error('[api/chat] Failed to start Gemini stream:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    try {
      let emittedText = false;
      for await (const event of stream) {
        if (clientDisconnected) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedText = true;
          sendSseEvent(res, { type: 'delta', text: event.delta.text });
        }
      }

      if (!clientDisconnected) {
        if (!emittedText) {
          sendSseEvent(res, {
            type: 'error',
            code: 'UPSTREAM_ERROR',
            error: 'Gemini returned an empty response. Try rephrasing your prompt and sending again.',
          });
        } else {
          sendSseEvent(res, { type: 'done' });
        }
        res.end();
      }
    } catch (error) {
      console.error('[api/chat] Stream interrupted:', error);
      const formatted = formatGeminiError(error);
      if (!clientDisconnected) {
        sendSseEvent(res, {
          type: 'error',
          code: formatted.code,
          error: formatted.message,
        });
        res.end();
      }
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ code: 'NOT_FOUND', error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(503).send('Production build not found. Run "npm run build" first.');
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`AI Studio GitHub Starter running at http://localhost:${PORT}`);
    if (!isGeminiConfigured()) {
      console.warn(
        'Warning: GEMINI_API_KEY is not set. Add it to .env (or Settings > Secrets) before sending chat messages.',
      );
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
