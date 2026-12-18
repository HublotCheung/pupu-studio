/* Hublot_Cheung */
import {translate} from '../../i18n';
import {validRemote} from '../geminiFiles';
import type { AgentMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from '../types';
import {invalid,media,post,userText} from '../wire';
import {reasoning} from '../capabilities';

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
      push('user', [{ text: userText(message) },...media(message).map(a=>a.remote?{fileData:{mimeType:a.remote.mime,fileUri:a.remote.uri}}:{inlineData:{mimeType:a.mime,data:a.data}})]);
    } else if (message.role === 'assistant') {
      if(message.replay?.blocks){push('model',message.replay.blocks);continue;}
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
    if(req.messages.some(m=>m.attachments?.some(a=>a.remote&&!validRemote(a))))throw Error(translate(req.locale,'chat.uploadExpired'));
    const base = this.config.baseUrl.replace(/\/+$/, '');
    if (!base) throw new Error('Base URL is empty');
    if (!this.config.model.trim()) throw new Error('Model name is empty');
    const url = `${base}/models/${encodeURIComponent(this.config.model.trim().replace(/^models\//,''))}:generateContent`;
    const body = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: toGeminiContents(req.messages),
      tools: [
        {
          functionDeclarations: req.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parametersJsonSchema: tool.parameters,
          })),
        },
      ],
      generationConfig: reasoning({provider:'gemini',model:this.config.model},req.depth),
    };
    const data = (await post(url,{'Content-Type':'application/json',...(this.config.apiKey?{'x-goog-api-key':this.config.apiKey}:{})},body,req)) as {
      candidates?: {
        content?: {
          parts?: {
            text?: string;
            thought?:boolean;
            functionCall?: { name?: string; args?: Record<string, unknown> };
          }[];
        };
      }[];
    };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    let text = '';
    const toolCalls: ToolCall[] = [];
    for (const part of parts) {
      if (!part.thought && typeof part.text === 'string') text += part.text;
      if (part.functionCall?.name) {
        toolCalls.push({
          id: `gemini_${toolCalls.length}`,
          name: part.functionCall.name,
          arguments: part.functionCall.args ?? {},
        });
      }
    }
    if(!text.trim()&&!toolCalls.length)invalid(req.locale);
    return { text: text.trim() ? text : undefined, toolCalls,replay:{blocks:parts} };
  }
}
