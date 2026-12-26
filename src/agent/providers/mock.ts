/* Hublot_Cheung */
import { translate, type Locale } from '../../i18n';
import type { ChatProvider, ChatRequest, ChatResponse, ToolCall, ToolResult } from '../types';

const STYLE_IDS = ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] as const;
type MockStyle = (typeof STYLE_IDS)[number];

export function detectStyle(text: string): MockStyle | undefined {
  if (/\blo-?fi\b/.test(text) || text.includes('洛-fi')) return 'lofi';
  if (text.includes('house')) return 'house';
  if (text.includes('trap')) return 'trap';
  if (text.includes('synthwave') || text.includes('synth wave')) return 'synthwave';
  if (text.includes('cinematic') || text.includes('电影') || text.includes('電影')) return 'cinematic';
  if (text.includes('world') || text.includes('世界音乐') || text.includes('世界音樂')) return 'world';
  return undefined;
}

export function detectBpm(text: string): number | undefined {
  const patterns = [/(\d{2,3})\s*bpm/, /bpm\s*[:=]?\s*(\d{2,3})/, /(?:速度|tempo)[^\d]{0,8}(\d{2,3})/];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) {
      const value = parseInt(match[1], 10);
      if (value >= 40 && value <= 240) return value;
    }
  }
  return undefined;
}

export function detectBars(text: string): number | undefined {
  const patterns = [/(\d{1,2})\s*(?:小节|小節|bars?)/, /(?:bars?|小节|小節)\s*(\d{1,2})/];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) {
      const value = parseInt(match[1], 10);
      if (value >= 1 && value <= 64) return value;
    }
  }
  return undefined;
}

function call(id: string, name: string, args: Record<string, unknown>): ToolCall {
  return { id, name, arguments: args };
}

export function finalFromToolResult(req: ChatRequest, locale: Locale): ChatResponse | null {
  const toolMessages = req.messages.filter((m) => m.role === 'tool');
  if (toolMessages.length === 0) return null;
  const parsed: ToolResult[] = [];
  for (const message of toolMessages) {
    try {
      parsed.push(JSON.parse(message.content) as ToolResult);
    } catch {
      // ignore unreadable tool result
    }
  }
  if (parsed.length === 0) return null;
  // Prefer the most meaningful result from this turn (arrangement > mix > asset > tempo > other).
  const priority: Record<string, number> = {
    arrangement: 5,
    mix: 4,
    asset: 3,
    search: 2,
    tempo: 1,
  };
  parsed.sort((a, b) => {
    const pa = priority[String(a.meta?.kind ?? '')] ?? 0;
    const pb = priority[String(b.meta?.kind ?? '')] ?? 0;
    return pb - pa;
  });
  const result = parsed[0];
  if (!result) return null;
  if (!result.ok) {
    return { text: `⚠️ ${result.error ?? result.summary}${result.hint ? ` (${result.hint})` : ''}`, toolCalls: [] };
  }
  const meta = result.meta ?? {};
  const kind = String(meta.kind ?? '');
  if(kind==='reference'||kind==='section')return {text:result.summary,toolCalls:[]};
  if (kind === 'arrangement') {
    const style = String(meta.style ?? 'lofi');
    const bars = Number(meta.bars ?? 16);
    const bpm = Number(parsed.find(r=>r.ok&&r.meta?.kind==='tempo')?.meta?.bpm??meta.bpm??90);
    const assets = String(meta.assets ?? '');
    const text = assets
      ? translate(locale, 'mock.arrangementAssets', { style, bars, bpm, assets })
      : translate(locale, 'mock.arrangement', { style, bars, bpm });
    return { text, toolCalls: [] };
  }
  if (kind === 'tempo') {
    return { text: translate(locale, 'mock.tempo', { bpm: Number(meta.bpm ?? 90) }), toolCalls: [] };
  }
  if (kind === 'mix') {
    return {
      text: `${translate(locale, 'mock.mix')}${result.summary ? `\n${result.summary}` : ''}`,
      toolCalls: [],
    };
  }
  if (kind === 'search') {
    return {
      text: result.summary,
      toolCalls: [],
    };
  }
  if (kind === 'asset' && meta.asset) {
    return { text: `${String(meta.asset)} — ${translate(locale, 'mock.done')}`, toolCalls: [] };
  }
  return { text: translate(locale, 'mock.done'), toolCalls: [] };
}

export class MockProvider implements ChatProvider {
  id = 'mock';
  name = 'Demo (Mock)';

  async chat(req: ChatRequest): Promise<ChatResponse> {
    const locale = req.locale;
    const last = req.messages[req.messages.length - 1];
    if (!last) return { text: translate(locale, 'mock.greeting'), toolCalls: [] };
    if (last.role === 'tool') {
      const response = finalFromToolResult(req, locale);
      if (response) return response;
    }

    const userMessage = [...req.messages].reverse().find((m) => m.role === 'user');
    if (!userMessage) return { text: translate(locale, 'mock.greeting'), toolCalls: [] };
    const text = userMessage.content.toLowerCase();
    const stamp = Date.now().toString(36);
    let counter = 0;
    const nextId = () => `mock_${stamp}_${counter++}`;

    const trimmed = text.trim();
    const isGreeting =
      /^(hi|hello|hey)\b/.test(trimmed) || /^(你好|您好|嗨|哈囉|哈啰)/.test(trimmed);
    const isHelp = /help|能做什么|帮助|幫助|what can you do/.test(text) && !detectStyle(text) && !detectBars(text);

    if (isGreeting || isHelp) {
      return { text: translate(locale, 'mock.greeting'), toolCalls: [] };
    }

    if (/混音|mixing|\bmix\b/.test(text)) {
      return {
        text: undefined,
        toolCalls: [call(nextId(), 'suggest_mix', { apply: true })],
      };
    }

    const style = detectStyle(text);
    const bpm = detectBpm(text);
    const bars = detectBars(text);
    const useAssets = /素材|素材庫|素材库|library|asset|pack|鼓組|鼓组|drum kit|电钢|電鋼|electric piano|采样|取樣/.test(text);
    const arrangementIntent =
      Boolean(style || bars) || /编曲|編曲|伴奏|beat|groove|律动|律動|track|arrangement|make|做一段|来一段|來一段|生成/.test(text);

    if (arrangementIntent) {
      const chosenStyle: MockStyle = style ?? 'lofi';
      const chosenBars = bars ?? 16;
      const toolCalls: ToolCall[] = [
        call(nextId(), 'generate_arrangement', {
          style: chosenStyle,
          bars: chosenBars,
          seed: 42,
          useAssets,
        }),
      ];
      if (bpm) {
        toolCalls.push(call(nextId(), 'update_project', { bpm }));
      }
      return { text: undefined, toolCalls };
    }

    if (bpm && /bpm|速度|tempo/.test(text)) {
      return {
        text: undefined,
        toolCalls: [call(nextId(), 'update_project', { bpm })],
      };
    }

    return { text: translate(locale, 'mock.unsupported'), toolCalls: [] };
  }
}
