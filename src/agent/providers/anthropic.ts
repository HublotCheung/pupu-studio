/* Hublot_Cheung */
import type { AgentMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from '../types';
import {endpoint,invalid,media,post,userText} from '../wire';
import {reasoning} from '../capabilities';

export interface AnthropicConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: unknown[];
}

export function toAnthropicMessages(messages: AgentMessage[]): AnthropicMessage[] {
  const out: AnthropicMessage[] = [];
  let pendingToolResults: unknown[] = [];

  const push = (role: 'user' | 'assistant', blocks: unknown[]) => {
    if (blocks.length === 0) return;
    const last = out[out.length - 1];
    if (last && last.role === role) {
      last.content.push(...blocks);
    } else {
      out.push({ role, content: [...blocks] });
    }
  };

  const flushToolResults = () => {
    if (pendingToolResults.length > 0) {
      push('user', pendingToolResults);
      pendingToolResults = [];
    }
  };

  for (const message of messages) {
    if (message.role === 'user') {
      flushToolResults();
      push('user', [{ type: 'text', text: userText(message) },...media(message).map(a=>({type:a.kind==='pdf'?'document':'image',source:{type:'base64',media_type:a.mime,data:a.data}}))]);
    } else if (message.role === 'assistant') {
      flushToolResults();
      if(message.replay?.blocks){push('assistant',message.replay.blocks);continue;}
      const blocks: unknown[] = [];
      if (message.content.trim()) blocks.push({ type: 'text', text: message.content });
      if (message.toolCalls && message.toolCalls.length > 0) {
        for (const call of message.toolCalls) {
          blocks.push({
            type: 'tool_use',
            id: call.id,
            name: call.name,
            input: call.arguments ?? {},
          });
        }
      }
      push('assistant', blocks);
    } else if (message.role === 'tool') {
      pendingToolResults.push({
        type: 'tool_result',
        tool_use_id: message.toolCallId ?? '',
        content: message.content,
      });
    }
  }
  flushToolResults();
  return out;
}

export class AnthropicProvider implements ChatProvider {
  id = 'anthropic';
  name = 'Anthropic Claude';
  private config: AnthropicConfig;

  constructor(config: AnthropicConfig) {
    this.config = config;
  }

  async chat(req: ChatRequest): Promise<ChatResponse> {
    const base = this.config.baseUrl.replace(/\/+$/, '');
    if (!base) throw new Error('Base URL is empty');
    if (!this.config.model.trim()) throw new Error('Model name is empty');
    const url = endpoint(base,'/v1/messages');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
    };
    if (this.config.apiKey.trim()) headers['x-api-key'] = this.config.apiKey.trim();
    if(this.config.apiKey.trim() && typeof window!=='undefined')headers['anthropic-dangerous-direct-browser-access']='true';

    const body = {
      model: this.config.model.trim(),
      max_tokens: 2048,
      ...reasoning({provider:'anthropic',model:this.config.model},req.depth),
      system: req.system,
      messages: toAnthropicMessages(req.messages),
      tools: req.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
      })),
    };

    const data = (await post(url,headers,body,req)) as {
      content?: { type?: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }[];
    };
    let text = '';
    const toolCalls: ToolCall[] = [];
    for (const block of data.content ?? []) {
      if (block.type === 'text' && typeof block.text === 'string') {
        text += block.text;
      } else if (block.type === 'tool_use' && block.name) {
        toolCalls.push({
          id: block.id ?? `toolu_${toolCalls.length}`,
          name: block.name,
          arguments: block.input ?? {},
        });
      }
    }
    if(!text.trim()&&!toolCalls.length)invalid(req.locale);
    return { text: text.trim() ? text : undefined, toolCalls,replay:{blocks:data.content} };
  }
}
