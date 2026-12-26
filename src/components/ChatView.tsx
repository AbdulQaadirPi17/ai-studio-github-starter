import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatErrorState, ChatMessage, ServerStatus } from '../types';
import { CopyButton } from './CopyButton';
import { MessageContent } from './MessageContent';

const STARTER_PROMPTS = [
  {
    title: 'Plan a clean README',
    prompt: 'Write a concise GitHub README outline for a React and Express starter using Gemini.',
  },
  {
    title: 'Understand API key safety',
    prompt: 'Explain how a server-side Express route keeps GEMINI_API_KEY out of client-side JavaScript.',
  },
  {
    title: 'Draft a pull request checklist',
    prompt: 'Create a short pull request review checklist for a small full-stack TypeScript web app.',
  },
  {
    title: 'Handle API errors gracefully',
    prompt: 'Show a simple pattern for handling 429 rate limits and missing environment variables in Express.',
  },
];

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface ChatViewProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  error: ChatErrorState | null;
  serverStatus: ServerStatus;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onRetryLastError: () => void;
  onOpenSetup: () => void;
}

export function ChatView({
  messages,
  isStreaming,
  error,
  serverStatus,
  onSendMessage,
  onStopStreaming,
  onRetryLastError,
  onOpenSetup,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming, error]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  function submitDraft() {
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    onSendMessage(trimmed);
    setDraft('');
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submitDraft();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitDraft();
    }
  }

  const lastMessage = messages[messages.length - 1];
  const waitingForFirstToken =
    isStreaming && (!lastMessage || lastMessage.role !== 'assistant' || !lastMessage.text);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Missing API key notice */}
      {!serverStatus.loading && serverStatus.configured === false && (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50 px-4 sm:px-6 py-3 shrink-0"
        >
          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-amber-950">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertTriangle
                className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <span>
                {serverStatus.error
                  ? serverStatus.error
                  : 'GEMINI_API_KEY is not configured on the server yet. Add it to your environment before chatting.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSetup}
              className="self-start sm:self-auto text-sm font-semibold text-amber-950 underline underline-offset-2 hover:text-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open setup guide
            </button>
          </div>
        </div>
      )}

      {/* Scrollable conversation area */}
      <div
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-8"
        aria-live="polite"
        aria-busy={isStreaming}
      >
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <div className="py-8 sm:py-16">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Try Gemini in your own repo
              </h1>
              <p className="mt-3 text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Send a message to test the server-side Gemini connection, or open{' '}
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
                >
                  Setup &amp; GitHub
                </button>{' '}
                for local environment steps and publishing commands.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onSendMessage(item.prompt)}
                    disabled={isStreaming}
                    className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                    <div className="mt-1 text-sm text-slate-600 leading-snug">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-8 pb-4">
              {messages.map((message, index) => {
                const isUser = message.role === 'user';
                const isActiveStream =
                  isStreaming && !isUser && index === messages.length - 1;

                if (isUser) {
                  return (
                    <div key={message.id} className="flex flex-col items-end gap-1.5">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl bg-slate-900 text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                        {message.text}
                      </div>
                      <span className="text-xs text-slate-500 font-mono tabular-nums px-1">
                        You · {formatTime(message.createdAt)}
                      </span>
                    </div>
                  );
                }

                return (
                  <article key={message.id} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900 text-sm font-sans">
                          Gemini
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTime(message.createdAt)}
                        </span>
                      </div>
                      {!isActiveStream && message.text && (
                        <CopyButton text={message.text} label="Copy" copiedLabel="Copied" />
                      )}
                    </div>

                    {message.text ? (
                      <div className="min-w-0">
                        <MessageContent text={message.text} />
                        {isActiveStream && (
                          <span
                            className="inline-block w-2 h-4 ml-1 bg-blue-700 align-middle animate-pulse"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">Thinking...</p>
                    )}
                  </article>
                );
              })}

              {waitingForFirstToken && (!lastMessage || lastMessage.role === 'user') && (
                <div className="flex flex-col gap-2" role="status">
                  <div className="text-sm font-semibold text-slate-900">Gemini</div>
                  <p className="text-sm text-slate-500">Thinking...</p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-950"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle
                      className="w-5 h-5 text-red-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-semibold">
                        {error.code === 'MISSING_API_KEY'
                          ? 'Gemini API key is missing'
                          : error.code === 'INVALID_API_KEY'
                            ? 'Gemini API key was rejected'
                            : error.code === 'RATE_LIMITED'
                              ? 'Rate limit reached'
                              : 'Unable to complete request'}
                      </p>
                      <p className="text-red-900 leading-relaxed">{error.message}</p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={onRetryLastError}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenSetup}
                          className="text-xs font-semibold text-red-900 underline underline-offset-2 hover:text-red-700 whitespace-nowrap cursor-pointer"
                        >
                          View setup instructions
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 bg-[#F8F9FB] px-4 sm:px-6 pt-3 pb-4 shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="rounded-2xl border border-slate-300 bg-white focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-700/15 transition-shadow">
            <label htmlFor="chat-message-input" className="sr-only">
              Message Gemini
            </label>
            <textarea
              id="chat-message-input"
              ref={textareaRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Gemini anything..."
              rows={1}
              aria-describedby="chat-composer-hint"
              className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none max-h-[180px]"
            />
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              <span
                id="chat-composer-hint"
                className="text-xs text-slate-500 pl-1"
              >
                Enter to send · Shift + Enter for new line
              </span>
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  aria-label="Stop generating response"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Send</span>
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
