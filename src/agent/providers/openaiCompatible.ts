/* Hublot_Cheung */
import type { AgentMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from '../types';
import {endpoint,post,invalid,media,userText} from '../wire';
import {reasoning} from '../capabilities';

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null | Record<string,unknown>[];
  reasoning_content?: string;
  reasoning_details?:Record<string,unknown>[];
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

function toOpenAIMessages(system: string, messages: AgentMessage[]): OpenAIMessage[] {
  const out: OpenAIMessage[] = [{ role: 'system', content: system }];
  for (const message of messages) {
    if (message.role === 'user') {
      const files=media(message), text=userText(message);
      out.push({ role: 'user', content:files.length?[{type:'text',text},...files.map(a=>({type:'image_url',image_url:{url:`data:${a.mime};base64,${a.data}`}}))]:text });
    } else if (message.role === 'assistant') {
      if (message.toolCalls && message.toolCalls.length > 0) {
        out.push({
          role: 'assistant',
          content: message.content || null,
          ...(message.replay?.reasoning!==undefined?{reasoning_content:message.replay.reasoning}:{}),
          ...(message.replay?.details?{reasoning_details:message.replay.details}:{}),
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
  provider?:string;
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
    const url = endpoint(base,'/chat/completions');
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
      ...reasoning({provider:this.config.provider??'openai-compatible',model:this.config.model},req.depth),
    };

    const data = (await post(url,headers,body,req)) as {
      choices?: {
        message?: {
          content?: string | null;
          reasoning_content?:string;
          reasoning_details?:Record<string,unknown>[];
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
          invalid(req.locale);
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

    if(!message?.content?.trim()&&!toolCalls.length)invalid(req.locale);
    return {
      replay:{reasoning:message?.reasoning_content,details:message?.reasoning_details},
      text: typeof message?.content === 'string' && message.content.trim() ? message.content : undefined,
      toolCalls,
    };
  }
}
