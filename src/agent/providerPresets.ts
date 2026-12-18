/* Hublot_Cheung */
import type { ProviderConfig } from './types';

export type ProviderProtocol = 'mock' | 'openai-compatible' | 'anthropic' | 'gemini' | 'quick' | 'browser';

export interface ProviderPreset {
  id: string;
  label: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  model: string;
  keyOptional?: boolean;
  local?: boolean;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  { id: 'mock', label: 'Demo (Mock)', protocol: 'mock', baseUrl: '', model: '', keyOptional: true },
  { id: 'quick', label: 'Quick composer', protocol: 'quick', baseUrl:'',model:'Quick composer',keyOptional:true },
  { id: 'browser', label: 'Qwen · Web', protocol: 'browser', baseUrl:'',model:'Qwen2.5-0.5B',keyOptional:true },
  { id: 'openrouter', label: 'OpenRouter', protocol:'openai-compatible', baseUrl:'https://openrouter.ai/api/v1',model:'openrouter/free' },
  { id: 'ecnu', label:'ChatECNU',protocol:'openai-compatible',baseUrl:'https://chat.ecnu.edu.cn/open/api/v1',model:'ecnu-max' },
  { id: 'openai', label: 'OpenAI', protocol: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'anthropic', label: 'Anthropic Claude', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-5' },
  { id: 'gemini', label: 'Google Gemini', protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' },
  { id: 'deepseek', label: 'DeepSeek', protocol: 'openai-compatible', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'qwen', label: '通义千问 Qwen', protocol: 'openai-compatible', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'kimi', label: 'Kimi (Moonshot)', protocol: 'openai-compatible', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { id: 'zhipu', label: '智谱 GLM (Zhipu)', protocol: 'openai-compatible', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  { id: 'doubao', label: '豆包 Doubao (Volcengine Ark)', protocol: 'openai-compatible', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-1-5-pro-32k-250115' },
  { id: 'minimax', label: 'MiniMax', protocol: 'openai-compatible', baseUrl: 'https://api.minimax.chat/v1', model: 'MiniMax-Text-01' },
  { id: 'xai', label: 'xAI Grok', protocol: 'openai-compatible', baseUrl: 'https://api.x.ai/v1', model: 'grok-3-mini' },
  { id: 'mistral', label: 'Mistral AI', protocol: 'openai-compatible', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-large-latest' },
  { id: 'ollama', label: 'Ollama (Local)', protocol: 'openai-compatible', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1', keyOptional: true, local: true },
  { id: 'openai-compatible', label: 'Custom OpenAI-compatible', protocol: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'custom-model' },
];

const PRESET_MAP = new Map(PROVIDER_PRESETS.map((preset) => [preset.id, preset]));

export function getProviderPreset(id: string | undefined): ProviderPreset | undefined {
  if (!id) return undefined;
  return PRESET_MAP.get(id);
}

export function defaultProviderConfig(): ProviderConfig {
  return {
    provider: 'quick',
    baseUrl: '',
    apiKey: '',
    model: 'Quick composer',
    proxyUrl: '',
  };
}

/** 本地检查配置完整性；不会发送探测请求或验证账户余额。 */
export function providerSetupIssue(config: ProviderConfig): 'provider' | 'model' | 'url' | 'key' | null {
  const { preset, baseUrl, apiKey, viaProxy } = resolveProviderEndpoint(config);
  if (preset.protocol === 'mock') return 'provider';
  if(preset.protocol==='quick'||preset.protocol==='browser')return null;
  if (!config.model.trim()) return 'model';
  if (!viaProxy && !config.baseUrl.trim()) return 'url';
  try {
    const url = viaProxy && /^\/(?!\/)/.test(baseUrl)
      ? new URL(baseUrl, 'https://studio.invalid')
      : new URL(baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return 'url';
  } catch {
    return 'url';
  }
  return !viaProxy && !preset.keyOptional && !apiKey ? 'key' : null;
}

export function resolveProviderEndpoint(config: ProviderConfig): {
  preset: ProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string;
  viaProxy: boolean;
} {
  const preset = getProviderPreset(config.provider) ?? PROVIDER_PRESETS[0];
  const proxyUrl = (config.proxyUrl ?? '').trim().replace(/\/+$/, '');
  const viaProxy = proxyUrl.length > 0 && preset.protocol !== 'mock';
  const baseUrl = (viaProxy ? proxyUrl : config.baseUrl || preset.baseUrl).trim().replace(/\/+$/, '');
  const apiKey = viaProxy ? '' : (config.apiKey ?? '').trim();
  const model = (config.model || preset.model).trim();
  return { preset, baseUrl, apiKey, model, viaProxy };
}
