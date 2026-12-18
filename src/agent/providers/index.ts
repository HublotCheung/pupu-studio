/* Hublot_Cheung */
import type { ChatProvider, ProviderConfig } from '../types';
import { resolveProviderEndpoint } from '../providerPresets';
import { AnthropicProvider } from './anthropic';
import { GeminiProvider } from './gemini';
import { MockProvider } from './mock';
import { OpenAICompatibleProvider } from './openaiCompatible';
import {QuickComposer} from './quick';
import {STUDIO_RELAY,relayEligible} from '../webRelay';
import {depthVendor} from '../capabilities';

export { AnthropicProvider, toAnthropicMessages } from './anthropic';
export { GeminiProvider, toGeminiContents } from './gemini';
export { MockProvider } from './mock';
export { OpenAICompatibleProvider } from './openaiCompatible';

/** Create a provider adapter from the local provider config (multi-vendor). */
export function createProvider(config: ProviderConfig): ChatProvider {
  const { preset, baseUrl, apiKey, model } = resolveProviderEndpoint(config);
  if (preset.protocol === 'mock') return new MockProvider();
  if(preset.protocol==='quick')return new QuickComposer();
  if(preset.protocol==='browser')return {id:'browser',name:'Qwen2.5-0.5B',async chat(req){const {browserChat}=await import('./browser');return browserChat(req);}};
  const provider=preset.protocol==='anthropic'?new AnthropicProvider({baseUrl,apiKey,model}):
    preset.protocol==='gemini'?new GeminiProvider({baseUrl,apiKey,model}):new OpenAICompatibleProvider({ baseUrl, apiKey, model,provider:depthVendor(config) });
  const hosted=typeof document!=='undefined'&&!!document.querySelector('meta[name="pupu-model-bridge"][content="same-origin"]');
  const remote=config.hostedRelay&&config.routingVersion===2&&relayEligible(config);
  if(!config.proxyUrl?.trim()&&(remote||hosted||(config.routingVersion===2&&config.localBridge))){
    const chat=provider.chat.bind(provider);
    provider.chat=req=>chat({...req,bridge:remote?STUDIO_RELAY:hosted?'/api/studio-link':'http://127.0.0.1:8788/api/studio-link'});
  }
  return provider;
}
