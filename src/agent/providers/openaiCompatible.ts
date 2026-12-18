/* Hublot_Cheung */
import type { AgentMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from '../types';

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

function toOpenAIMessages(system: string, messages: AgentMessage[]): OpenAIMessage[] {
  const out: OpenAIMessage[] = [{ role: 'system', content: system }];
  for (const message of messages) {
    if (message.role === 'user') {
      out.push({ role: 'user', content: message.content });
    } else if (message.role === 'assistant') {
      if (message.toolCalls && message.toolCalls.length > 0) {
        out.push({
          role: 'assistant',
          content: message.content || null,
          tool_calls: message.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: JSON.stringify(tc.arguments ?? {}) },
          })),
        });
      } else {
        out.push({ role: 'assistant', content: message.content });
      }
    } else if (message.role === 'tool') {
      out.push({
        role: 'tool',
        tool_call_id: message.toolCallId ?? '',
        content: message.content,
      });
    }
  }
  return out;
}

export interface OpenAICompatibleConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export class OpenAICompatibleProvider implements ChatProvider {
  id = 'openai-compatible';
  name = 'OpenAI Compatible';
  private config: OpenAICompatibleConfig;

  constructor(config: OpenAICompatibleConfig) {
    this.config = config;
  }

  async chat(req: ChatRequest): Promise<ChatResponse> {
    const base = this.config.baseUrl.trim().replace(/\/+$/, '');
    if (!base) throw new Error('Base URL is empty');
    if (!this.config.model.trim()) throw new Error('Model name is empty');
    const url = `${base}/chat/completions`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.config.apiKey.trim()) headers.Authorization = `Bearer ${this.config.apiKey.trim()}`;

    const body = {
      model: this.config.model.trim(),
      messages: toOpenAIMessages(req.system, req.messages),
      tools: req.tools.map((tool) => ({
        type: 'function',
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      })),
      tool_choice: 'auto',
      temperature: 0.7,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: req.signal,
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      throw new Error(`Model request failed (${res.status}): ${errorText.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: {
        message?: {
          content?: string | null;
          tool_calls?: {
            id?: string;
            type?: string;
            function?: { name?: string; arguments?: string };
          }[];
        };
      }[];
    };

    const message = data.choices?.[0]?.message;
    const toolCalls: ToolCall[] = [];
    if (Array.isArray(message?.tool_calls)) {
      message.tool_calls.forEach((tc, index) => {
        let args: Record<string, unknown> = {};
        try {
          args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          args = {};
        }
        if (tc.function?.name) {
          toolCalls.push({
            id: tc.id ?? `call_${index}`,
            name: tc.function.name,
            arguments: args,
          });
        }
      });
    }

    return {
      text: typeof message?.content === 'string' && message.content.trim() ? message.content : undefined,
      toolCalls,
    };
  }
}
