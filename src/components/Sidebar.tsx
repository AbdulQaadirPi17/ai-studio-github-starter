import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { ActiveView, Conversation, ServerStatus } from '../types';

interface SidebarProps {
  activeView: ActiveView;
  conversations: Conversation[];
  activeConversationId: string | null;
  serverStatus: ServerStatus;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: ActiveView) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

export function Sidebar({
  activeView,
  conversations,
  activeConversationId,
  serverStatus,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[264px] shrink-0">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('chat');
            onCloseMobile();
          }}
          className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          AI Studio Starter
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Workspace sections" className="px-3 pt-4 pb-3 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('chat');
            onCloseMobile();
          }}
          aria-current={activeView === 'chat' ? 'page' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'chat'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('setup');
            onCloseMobile();
          }}
          aria-current={activeView === 'setup' ? 'page' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'setup'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Setup &amp; GitHub</span>
        </button>
      </nav>

      {/* Conversations list */}
      <div className="flex-1 min-h-0 flex flex-col border-t border-slate-200 px-3 pt-3">
        <div className="flex items-center justify-between px-2 mb-2 shrink-0">
          <span className="text-xs font-medium text-slate-500">Conversations</span>
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-0.5 pb-4">
          {conversations.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-500 leading-relaxed">
              Your local chat history appears here once you send a message.
            </p>
          ) : (
            conversations.map((conversation) => {
              const isActive =
                activeView === 'chat' && conversation.id === activeConversationId;
              return (
                <div
                  key={conversation.id}
                  className={`group flex items-center rounded-lg transition-colors ${
                    isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conversation.id);
                      onCloseMobile();
                    }}
                    className={`flex-1 min-w-0 text-left px-2.5 py-2 text-sm truncate cursor-pointer ${
                      isActive ? 'font-medium text-slate-900' : 'text-slate-700'
                    }`}
                    title={conversation.title}
                  >
                    {conversation.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conversation.id)}
                    aria-label={`Delete conversation ${conversation.title}`}
                    className="p-2 mr-0.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 focus:opacity-100 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Environment readiness footer */}
      <div className="border-t border-slate-200 px-4 py-3.5 space-y-2 shrink-0">
        <div className="text-xs text-slate-500 font-mono truncate">
          {serverStatus.model}
        </div>
        <button
          type="button"
          onClick={() => {
            onSelectView('setup');
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2 text-left text-xs font-medium transition-colors cursor-pointer"
        >
          {serverStatus.loading ? (
            <>
              <Loader2
                className="w-3.5 h-3.5 text-slate-500 animate-spin shrink-0"
                aria-hidden="true"
              />
              <span className="text-slate-600">Checking environment</span>
            </>
          ) : serverStatus.configured ? (
            <>
              <CheckCircle2
                className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                aria-hidden="true"
              />
              <span className="text-emerald-800">API key detected</span>
            </>
          ) : (
            <>
              <AlertTriangle
                className="w-3.5 h-3.5 text-amber-700 shrink-0"
                aria-hidden="true"
              />
              <span className="text-amber-800 underline underline-offset-2">
                {serverStatus.error ? 'Server unavailable' : 'API key missing'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex h-full">{content}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
