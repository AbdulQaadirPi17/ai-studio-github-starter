export type ActiveView = 'chat' | 'setup';

export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface ServerStatus {
  loading: boolean;
  configured: boolean | null;
  model: string;
  error: string | null;
}

export interface ChatErrorState {
  code: string;
  message: string;
  failedPrompt: string;
}
