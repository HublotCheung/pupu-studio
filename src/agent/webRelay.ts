/* Hublot_Cheung */
import type {ProviderConfig} from './types';
import {getProviderPreset} from './providerPresets';
export const STUDIO_RELAY='https://37qjgx8t0y5b81ztj0k.traesite.bytedance.net/v1/compose';
export function relayEligible(config:ProviderConfig){
  const preset=getProviderPreset(config.provider);
  if(!preset||config.proxyUrl?.trim()||!config.apiKey?.trim())return false;
  const base=config.baseUrl.trim().replace(/\/+$/,'');
  if(preset.id==='openai-compatible'){
    // 旧版中 ChatECNU 等常由「自定义」保存。只匹配固定云厂商地址，绝不开放任意转发。
    return ['ecnu','openrouter','openai','deepseek','qwen','kimi','zhipu','doubao','minimax','xai','mistral']
      .some(id=>getProviderPreset(id)?.baseUrl===base);
  }
  return !['ollama','quick','mock','browser'].includes(preset.id)&&preset.baseUrl===base&&base.startsWith('https://');
}
