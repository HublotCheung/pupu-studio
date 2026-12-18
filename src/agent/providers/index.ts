/* Hublot_Cheung */
import type { ChatProvider, ProviderConfig } from '../types';
import { resolveProviderEndpoint } from '../providerPresets';
import { AnthropicProvider } from './anthropic';
import { GeminiProvider } from './gemini';
import { MockProvider } from './mock';
import { OpenAICompatibleProvider } from './openaiCompatible';

export { AnthropicProvider, toAnthropicMessages } from './anthropic';
export { GeminiProvider, toGeminiContents } from './gemini';
export { MockProvider } from './mock';
export { OpenAICompatibleProvider } from './openaiCompatible';

/** Create a provider adapter from the local provider config (multi-vendor). */
export function createProvider(config: ProviderConfig): ChatProvider {
  const { preset, baseUrl, apiKey, model } = resolveProviderEndpoint(config);
  if (preset.protocol === 'mock') return new MockProvider();
  if (preset.protocol === 'anthropic') {
    return new AnthropicProvider({ baseUrl, apiKey, model });
  }
  if (preset.protocol === 'gemini') {
    return new GeminiProvider({ baseUrl, apiKey, model });
  }
  return new OpenAICompatibleProvider({ baseUrl, apiKey, model,provider:preset.id });
}
