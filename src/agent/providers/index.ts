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
  const provider=preset.protocol==='anthropic'?new AnthropicProvider({baseUrl,apiKey,model}):
    preset.protocol==='gemini'?new GeminiProvider({baseUrl,apiKey,model}):new OpenAICompatibleProvider({ baseUrl, apiKey, model,provider:preset.id });
  const hosted=typeof document!=='undefined'&&!!document.querySelector('meta[name="pupu-model-bridge"][content="same-origin"]');
  if(!config.proxyUrl?.trim()&&(hosted||config.localBridge)){
    const chat=provider.chat.bind(provider);
    provider.chat=req=>chat({...req,bridge:hosted?'/api/studio-link':'http://127.0.0.1:8788/api/studio-link'});
  }
  return provider;
}
