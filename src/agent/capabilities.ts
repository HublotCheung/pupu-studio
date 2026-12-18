/* Hublot_Cheung */
import type { ProviderConfig } from './types';
export type Depth = 'auto'|'low'|'medium'|'high';
export type MediaKind = 'image'|'pdf'|'audio';
export interface Capabilities { depths:Depth[]; mode:'default'|'effort'|'budget'|'adaptive'|'gemini-budget'|'level'; media:MediaKind[] }
export function capabilities({provider,model}:Pick<ProviderConfig,'provider'|'model'>):Capabilities {
  const m=model.toLowerCase().trim(), all:Depth[]=['auto','low','medium','high'];
  const basic:Capabilities={depths:['auto'],mode:'default',media:[]};
  if(provider==='openai'){
    if(/^(o3(?:-mini)?|o4-mini|gpt-5(?:-mini|-nano)?)(?:-\d{4}-\d\d-\d\d)?$/.test(m))
      return {depths:all,mode:'effort',media:m.startsWith('o3-mini')?[]:['image']};
    if(/^gpt-(?:4o(?:-mini)?|4\.1(?:-mini|-nano)?)(?:-\d{4}-\d\d-\d\d)?$/.test(m))return {...basic,media:['image']};
  }
  if(provider==='anthropic' && /^claude-(?:sonnet|opus|haiku)-4/.test(m)){
    const base={...basic,media:['image','pdf'] as MediaKind[]};
    if(/^claude-(sonnet|opus)-4-6(?:-|$)/.test(m))return {...base,depths:all,mode:'adaptive'};
    if(/^claude-(sonnet|opus)-4(?:-5)?(?:-\d{8})?$/.test(m))return {...base,depths:all,mode:'budget'};
    return base;
  }
  if(provider==='gemini' && /^gemini-(2\.5|3(?:\.1)?)-(pro|flash)(?:-|$)/.test(m)){
    const media:MediaKind[]=['image','pdf','audio'];
    if(/^gemini-2\.5-(pro|flash)$/.test(m))return {depths:all,mode:'gemini-budget',media};
    if(/^gemini-3(?:\.1)?-(pro|flash)(?:-preview)?$/.test(m))return {depths:m.includes('flash')?all:['auto','low','high'],mode:'level',media};
    return {...basic,media};
  }
  return basic;
}
export function reasoning(config:Pick<ProviderConfig,'provider'|'model'>,depth:Depth='auto'):Record<string,unknown>{
  const caps=capabilities(config);
  if(depth==='auto'||!caps.depths.includes(depth))return {};
  const budget={low:1024,medium:4096,high:8192}[depth];
  switch(caps.mode){
    case 'effort': return {reasoning_effort:depth};
    case 'budget': return {thinking:{type:'enabled',budget_tokens:budget},max_tokens:budget+4096};
    case 'adaptive':return {thinking:{type:'adaptive'},output_config:{effort:depth}};
    case 'gemini-budget':return {thinkingConfig:{thinkingBudget:budget}};
    case 'level':return {thinkingConfig:{thinkingLevel:depth.toUpperCase()}};
    default:return {};
  }
}
export const MODEL_CHOICES:Record<string,string[]>={
  openai:['gpt-4o-mini','gpt-4.1','gpt-5','o3','o4-mini'],anthropic:['claude-sonnet-4-5','claude-sonnet-4-6','claude-opus-4-6'],
  gemini:['gemini-2.5-flash','gemini-2.5-pro','gemini-3-flash-preview'],deepseek:['deepseek-chat','deepseek-reasoner'],
};
