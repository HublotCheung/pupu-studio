/* Hublot_Cheung */
import type { Locale } from '../i18n';
import type { Depth, MediaKind } from './capabilities';
export interface Attachment { name:string; kind:MediaKind|'text'|'skill'|'midi'|'reference'; mime:string; data:string; sourceId?:string; sourceMime?:string; size?:number; delivery?:'excerpt'|'metadata'|'remote';remote?:{uri:string;mime:string;expires:number} }
export type RunStep={kind:'create'|'advice'|'brief'|'plan'|'tool'|'retry'|'fallback'|'verify';detail?:string;ok?:boolean};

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
  attachments?: Attachment[];
  replay?: {blocks?:Record<string,unknown>[];reasoning?:string;details?:Record<string,unknown>[]};
}

export interface ChatRequest {
  production?:{focus?:import('./productionSheet').Focus;form?:import('./productionSheet').FormSheet};
  musicAction?:'analyze'|'rebuild'|'inspire'|'melody'|'accompany';
  musicalContext?:string;
  selection?:{trackId:string;clipId:string;lengthBeats:number;name:string;kind:string;from?:number;to?:number};
  bridge?:string;
  progress?:(phase:'download'|'load'|'infer',percent?:number)=>void;
  system: string;
  messages: AgentMessage[];
  tools: ToolSpec[];
  signal?: AbortSignal;
  locale: Locale;
  depth?: Depth;
}

export interface ChatResponse {
  replay?: AgentMessage['replay'];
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
  localBridge?:boolean;
  hostedRelay?:boolean;
  routingVersion?:2;
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  proxyUrl?: string;
}
