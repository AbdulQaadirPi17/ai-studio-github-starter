import { Menu, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatView } from './components/ChatView';
import { SetupGuideView } from './components/SetupGuideView';
import { Sidebar } from './components/Sidebar';
import { ApiClientError, fetchServerStatus, streamChatCompletion } from './lib/api';
import { loadConversations, saveConversations } from './lib/storage';
import type {
  ActiveView,
  ChatErrorState,
  ChatMessage,
  Conversation,
  ServerStatus,
} from './types';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 42) return clean;
  return `${clean.slice(0, 42).trimEnd()}…`;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations(),
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const initial = loadConversations();
    return initial[0]?.id ?? null;
  });

  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    loading: true,
    configured: null,
    model: 'gemini-helium',
    error: null,
  });

  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<ChatErrorState | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const checkServerStatus = useCallback(async () => {
    setServerStatus((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const status = await fetchServerStatus();
      setServerStatus({
        loading: false,
        configured: status.configured,
        model: status.model,
        error: null,
      });
    } catch (err) {
      setServerStatus((prev) => ({
        loading: false,
        configured: false,
        model: prev.model,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to check server status. Ensure the Express server is running.',
      }));
    }
  }, []);

  useEffect(() => {
    void checkServerStatus();
  }, [checkServerStatus]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const messages = activeConversation?.messages ?? [];

  function stopStreaming() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }

  function handleNewChat() {
    stopStreaming();
    setChatError(null);
    setActiveConversationId(null);
    setActiveView('chat');
  }

  function handleSelectConversation(id: string) {
    stopStreaming();
    setChatError(null);
    setActiveConversationId(id);
    setActiveView('chat');
  }

  function handleDeleteConversation(id: string) {
    if (id === activeConversationId) {
      stopStreaming();
      setChatError(null);
    }
    setConversations((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (id === activeConversationId) {
        setActiveConversationId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  function handleClearActiveConversation() {
    if (!activeConversationId) return;
    handleDeleteConversation(activeConversationId);
  }

  async function sendMessagesToGemini(
    conversationId: string,
    historyForRequest: Array<Pick<ChatMessage, 'role' | 'text'>>,
    failedPrompt: string,
  ) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const assistantMessageId = createId();
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      text: '',
      createdAt: Date.now(),
    };

    setConversations((prev) =>
      prev.map((item) =>
        item.id === conversationId
          ? {
              ...item,
              updatedAt: Date.now(),
              messages: [...item.messages, assistantMessage],
            }
          : item,
      ),
    );

    setIsStreaming(true);
    setChatError(null);

    try {
      await streamChatCompletion({
        messages: historyForRequest,
        signal: controller.signal,
        onDelta: (chunk) => {
          setConversations((prev) =>
            prev.map((item) =>
              item.id === conversationId
                ? {
                    ...item,
                    updatedAt: Date.now(),
                    messages: item.messages.map((msg) =>
                      msg.id === assistantMessageId
                        ? { ...msg, text: msg.text + chunk }
                        : msg,
                    ),
                  }
                : item,
            ),
          );
        },
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Keep whatever partial content arrived before the user pressed Stop.
        setConversations((prev) =>
          prev.map((item) =>
            item.id === conversationId
              ? {
                  ...item,
                  messages: item.messages.filter(
                    (msg) => !(msg.id === assistantMessageId && !msg.text.trim()),
                  ),
                }
              : item,
          ),
        );
        return;
      }

      // Remove empty assistant placeholder so the error alert reads cleanly.
      setConversations((prev) =>
        prev.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                messages: item.messages.filter(
                  (msg) => !(msg.id === assistantMessageId && !msg.text.trim()),
                ),
              }
            : item,
        ),
      );

      if (err instanceof ApiClientError) {
        if (err.code === 'MISSING_API_KEY') {
          setServerStatus((prev) => ({ ...prev, configured: false, error: null }));
        }
        setChatError({
          code: err.code,
          message: err.message,
          failedPrompt,
        });
      } else {
        setChatError({
          code: 'NETWORK_ERROR',
          message:
            'Could not reach the server. Verify the app is running locally and try again.',
          failedPrompt,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsStreaming(false);
    }
  }

  function handleSendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const userMessage: ChatMessage = {
      id: createId(),
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
    };

    let targetConversationId = activeConversationId;
    let historyForRequest: Array<Pick<ChatMessage, 'role' | 'text'>>;

    if (!targetConversationId || !activeConversation) {
      targetConversationId = createId();
      const created: Conversation = {
        id: targetConversationId,
        title: deriveTitle(trimmed),
        messages: [userMessage],
        updatedAt: Date.now(),
      };
      setConversations((prev) => [created, ...prev]);
      setActiveConversationId(targetConversationId);
      historyForRequest = [{ role: 'user', text: trimmed }];
    } else {
      historyForRequest = [
        ...activeConversation.messages.map((m) => ({ role: m.role, text: m.text })),
        { role: 'user', text: trimmed },
      ];
      setConversations((prev) =>
        prev.map((item) =>
          item.id === targetConversationId
            ? {
                ...item,
                updatedAt: Date.now(),
                messages: [...item.messages, userMessage],
              }
            : item,
        ),
      );
    }

    setActiveView('chat');
    void sendMessagesToGemini(targetConversationId, historyForRequest, trimmed);
  }

  function handleRetryLastError() {
    if (!chatError || !activeConversationId || !activeConversation) return;
    const historyForRequest = activeConversation.messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));
    if (historyForRequest.length === 0) return;
    void sendMessagesToGemini(
      activeConversationId,
      historyForRequest,
      chatError.failedPrompt,
    );
  }

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-[#F8F9FB] text-slate-900">
      <Sidebar
        activeView={activeView}
        conversations={conversations}
        activeConversationId={activeConversationId}
        serverStatus={serverStatus}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={(view) => setActiveView(view)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
      />

      <main className="flex-1 min-w-0 flex flex-col h-full">
        {/* Clean single-row top header */}
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 whitespace-nowrap shrink-0">
                {activeView === 'chat' ? 'Chat' : 'Setup & GitHub'}
              </span>
              <span className="text-slate-300 shrink-0" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {activeView === 'chat'
                  ? activeConversation?.title ?? 'New conversation'
                  : 'Publishing guide'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeView === 'chat' && activeConversation ? (
              <>
                <button
                  type="button"
                  onClick={handleClearActiveConversation}
                  aria-label="Delete current conversation"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New chat</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView(activeView === 'chat' ? 'setup' : 'chat')}
                className="inline-flex items-center rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {activeView === 'chat' ? 'Setup guide' : 'Open chat'}
              </button>
            )}
          </div>
        </header>

        {activeView === 'chat' ? (
          <ChatView
            messages={messages}
            isStreaming={isStreaming}
            error={chatError}
            serverStatus={serverStatus}
            onSendMessage={handleSendMessage}
            onStopStreaming={stopStreaming}
            onRetryLastError={handleRetryLastError}
            onOpenSetup={() => setActiveView('setup')}
          />
        ) : (
          <SetupGuideView
            serverStatus={serverStatus}
            onRecheckStatus={() => void checkServerStatus()}
            onOpenChat={() => setActiveView('chat')}
          />
        )}
      </main>
    </div>
  );
}
