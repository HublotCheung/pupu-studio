/* Hublot_Cheung */
import type { AgentMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from '../types';

export interface GeminiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: Record<string, unknown>[];
}

export function toGeminiContents(messages: AgentMessage[]): GeminiContent[] {
  const out: GeminiContent[] = [];
  const push = (role: 'user' | 'model', parts: Record<string, unknown>[]) => {
    if (parts.length === 0) return;
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else out.push({ role, parts: [...parts] });
  };

  for (const message of messages) {
    if (message.role === 'user') {
      push('user', [{ text: message.content }]);
    } else if (message.role === 'assistant') {
      const parts: Record<string, unknown>[] = [];
      if (message.content.trim()) parts.push({ text: message.content });
      if (message.toolCalls && message.toolCalls.length > 0) {
        for (const call of message.toolCalls) {
          parts.push({ functionCall: { name: call.name, args: call.arguments ?? {} } });
        }
      }
      push('model', parts);
    } else if (message.role === 'tool') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(message.content);
      } catch {
        parsed = message.content;
      }
      const response = typeof parsed === 'object' && parsed !== null ? parsed : { result: parsed };
      push('user', [
        {
          functionResponse: {
            name: message.toolName ?? '',
            response: response as Record<string, unknown>,
          },
        },
      ]);
    }
  }
  return out;
}

export class GeminiProvider implements ChatProvider {
  id = 'gemini';
  name = 'Google Gemini';
  private config: GeminiConfig;

  constructor(config: GeminiConfig) {
    this.config = config;
  }

  async chat(req: ChatRequest): Promise<ChatResponse> {
    const base = this.config.baseUrl.replace(/\/+$/, '');
    if (!base) throw new Error('Base URL is empty');
    if (!this.config.model.trim()) throw new Error('Model name is empty');
    const keyParam = this.config.apiKey.trim()
      ? `?key=${encodeURIComponent(this.config.apiKey.trim())}`
      : '';
    const url = `${base}/models/${encodeURIComponent(this.config.model.trim())}:generateContent${keyParam}`;
    const body = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: toGeminiContents(req.messages),
      tools: [
        {
          functionDeclarations: req.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          })),
        },
      ],
      generationConfig: { temperature: 0.7 },
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Gemini request failed (${res.status}): ${text.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      candidates?: {
        content?: {
          parts?: {
            text?: string;
            functionCall?: { name?: string; args?: Record<string, unknown> };
          }[];
        };
      }[];
    };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    let text = '';
    const toolCalls: ToolCall[] = [];
    for (const part of parts) {
      if (typeof part.text === 'string') text += part.text;
      if (part.functionCall?.name) {
        toolCalls.push({
          id: `gemini_${toolCalls.length}`,
          name: part.functionCall.name,
          arguments: part.functionCall.args ?? {},
        });
      }
    }
    return { text: text.trim() ? text : undefined, toolCalls };
  }
}
