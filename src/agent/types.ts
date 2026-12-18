/* Hublot_Cheung */
import type { Locale } from '../i18n';

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AgentMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: ToolCall[];
}

export interface ChatRequest {
  system: string;
  messages: AgentMessage[];
  tools: ToolSpec[];
  signal?: AbortSignal;
  locale: Locale;
}

export interface ChatResponse {
  text?: string;
  toolCalls: ToolCall[];
}

export interface ChatProvider {
  id: string;
  name: string;
  chat(req: ChatRequest): Promise<ChatResponse>;
}

export interface AssetCandidate {
  assetId: string;
  type: string;
  name: string;
  packId: string;
  category?: string;
  tags: string[];
  bpm?: number;
  key?: string;
  bars?: number;
  device?: string;
}

export interface ToolResult {
  ok: boolean;
  summary: string;
  diffCount?: number;
  warnings?: string[];
  error?: string;
  hint?: string;
  candidates?: AssetCandidate[];
  meta?: Record<string, string | number>;
}

export interface ProviderConfig {
  provider: 'mock' | 'openai-compatible';
  baseUrl: string;
  apiKey: string;
  model: string;
}
