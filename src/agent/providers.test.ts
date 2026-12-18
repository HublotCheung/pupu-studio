/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import {
  AnthropicProvider,
  GeminiProvider,
  MockProvider,
  OpenAICompatibleProvider,
  createProvider,
  toAnthropicMessages,
  toGeminiContents,
} from './providers';
import { PROVIDER_PRESETS, getProviderPreset, providerSetupIssue, resolveProviderEndpoint } from './providerPresets';
import type { AgentMessage, ProviderConfig } from './types';

const config = (overrides: Partial<ProviderConfig>): ProviderConfig => ({
  provider: 'mock',
  baseUrl: '',
  apiKey: '',
  model: '',
  proxyUrl: '',
  ...overrides,
});

describe('provider presets and adapter factory', () => {
  it('requires an explicit real provider, endpoint, model and cloud credentials', () => {
    const saved = config({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: 'example' });
    expect(providerSetupIssue(saved)).toBeNull();
    for (const id of ['mock', 'unknown']) expect(providerSetupIssue({ ...saved, provider: id })).toBe('provider');
    expect(providerSetupIssue({ ...saved, model: '  ' })).toBe('model');
    expect(providerSetupIssue({ ...saved, apiKey: '  ' })).toBe('key');
    for (const baseUrl of ['', 'ftp://host', 'wrong-address']) expect(providerSetupIssue({ ...saved, baseUrl })).toBe('url');
  });

  it('allows keyless Ollama and server-side credentials on a valid proxy', () => {
    const local = config({ provider: 'ollama', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' });
    expect(providerSetupIssue(local)).toBeNull();
    for (const proxyUrl of ['/api/proxy', 'https://studio.example/api/proxy']) {
      expect(providerSetupIssue({ ...local, baseUrl: '', provider: 'gemini', proxyUrl })).toBeNull();
    }
    expect(providerSetupIssue({ ...local, provider: 'anthropic', proxyUrl: '//other-host' })).toBe('url');
  });
  it('covers all major LLM vendors with unique ids', () => {
    const ids = PROVIDER_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const required of [
      'mock',
      'openai',
      'anthropic',
      'gemini',
      'deepseek',
      'qwen',
      'kimi',
      'zhipu',
      'doubao',
      'minimax',
      'xai',
      'mistral',
      'ollama',
      'openai-compatible',
    ]) {
      expect(ids).toContain(required);
      expect(getProviderPreset(required)?.baseUrl !== undefined).toBe(true);
    }
    expect(getProviderPreset('anthropic')?.protocol).toBe('anthropic');
    expect(getProviderPreset('gemini')?.protocol).toBe('gemini');
    expect(getProviderPreset('ollama')?.keyOptional).toBe(true);
  });

  it('creates the right adapter for each protocol', () => {
    expect(createProvider(config({ provider: 'mock' }))).toBeInstanceOf(MockProvider);
    expect(createProvider(config({ provider: 'openai' }))).toBeInstanceOf(OpenAICompatibleProvider);
    expect(createProvider(config({ provider: 'deepseek' }))).toBeInstanceOf(OpenAICompatibleProvider);
    expect(createProvider(config({ provider: 'anthropic' }))).toBeInstanceOf(AnthropicProvider);
    expect(createProvider(config({ provider: 'gemini' }))).toBeInstanceOf(GeminiProvider);
  });

  it('resolves custom base URLs, models and proxy overrides', () => {
    const custom = resolveProviderEndpoint(
      config({ provider: 'deepseek', baseUrl: 'https://my-proxy.example/v1', model: 'my-model', apiKey: 'k' }),
    );
    expect(custom.baseUrl).toBe('https://my-proxy.example/v1');
    expect(custom.model).toBe('my-model');
    expect(custom.viaProxy).toBe(false);

    const proxied = resolveProviderEndpoint(
      config({ provider: 'anthropic', proxyUrl: 'http://localhost:8787/api/proxy/', apiKey: 'secret' }),
    );
    expect(proxied.baseUrl).toBe('http://localhost:8787/api/proxy');
    expect(proxied.apiKey).toBe('');
    expect(proxied.viaProxy).toBe(true);
    expect(proxied.model).toBe(getProviderPreset('anthropic')?.model);
  });
});

describe('vendor message mapping', () => {
  const messages: AgentMessage[] = [
    { role: 'user', content: 'make a beat' },
    {
      role: 'assistant',
      content: '',
      toolCalls: [{ id: 'call_1', name: 'update_project', arguments: { bpm: 90 } }],
    },
    { role: 'tool', toolCallId: 'call_1', toolName: 'update_project', content: '{"ok":true}' },
  ];

  it('maps tool calls and results for Anthropic Messages API', () => {
    const mapped = toAnthropicMessages(messages);
    expect(mapped[0]).toEqual({ role: 'user', content: [{ type: 'text', text: 'make a beat' }] });
    expect(mapped[1].role).toBe('assistant');
    expect(mapped[1].content[0]).toMatchObject({ type: 'tool_use', id: 'call_1', name: 'update_project' });
    expect(mapped[2].role).toBe('user');
    expect(mapped[2].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'call_1' });
  });

  it('maps tool calls and results for Gemini generateContent', () => {
    const mapped = toGeminiContents(messages);
    expect(mapped[0]).toEqual({ role: 'user', parts: [{ text: 'make a beat' }] });
    expect(mapped[1].role).toBe('model');
    expect(mapped[1].parts[0]).toMatchObject({ functionCall: { name: 'update_project' } });
    expect(mapped[2].role).toBe('user');
    expect(mapped[2].parts[0]).toMatchObject({ functionResponse: { name: 'update_project' } });
  });
});
