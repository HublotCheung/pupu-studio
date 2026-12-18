/* Hublot_Cheung */
import type {ProviderConfig} from './types';
export const DEPTHS=['auto','none','on','minimal','low','medium','high','xhigh','max'] as const;
export type Depth=typeof DEPTHS[number];
export type MediaKind='image'|'pdf'|'audio';
type Model=Pick<ProviderConfig,'provider'|'model'>&Partial<Pick<ProviderConfig,'baseUrl'>>;
type Mode='default'|'effort'|'switch-effort'|'switch'|'qwen-budget'|'budget'|'adaptive'|'gemini-budget'|'level'|'router';
export interface Capabilities {depths:Depth[]; mode:Mode; media:MediaKind[]}
const levels:Depth[]=['low','medium','high'];
const vision:MediaKind[]=['image'], docs:MediaKind[]=['image','pdf'],gemMedia:MediaKind[]=['image','pdf','audio'];
const profile=(mode:Mode,depths:Depth[],media:MediaKind[]=[]):Capabilities=>({mode,depths:['auto',...depths],media});
const vendorBases:Record<string,string>={'https://chat.ecnu.edu.cn/open/api/v1':'ecnu','https://openrouter.ai/api/v1':'openrouter','https://api.openai.com/v1':'openai','https://api.deepseek.com/v1':'deepseek','https://api.x.ai/v1':'xai'};
export function depthVendor(c:Model){return c.provider==='openai-compatible'?vendorBases[c.baseUrl?.trim().replace(/\/+$/,'')??'']??c.provider:c.provider;}
export function depthKey(c:Model){return JSON.stringify([c.provider,c.baseUrl?.replace(/\/+$/,'')??'',c.model.trim().toLowerCase()]);}
export const budgets={none:0,low:1024,medium:4096,high:8192} as const;
export function tokenBudget(d:Depth){return Object.hasOwn(budgets,d)?budgets[d as keyof typeof budgets]:undefined;}

// Public OpenRouter metadata (no key, conversation, custom endpoint, or model ID sent).
let catalog=new Map<string,Depth[]>(),updated=0,inflight:Promise<void>|undefined;
export function parseRouterLevels(data:unknown):Map<string,Depth[]>{
  const map=new Map<string,Depth[]>();if(!Array.isArray(data))return map;
  for(const r of data){if(typeof r?.id!=='string'||!r.reasoning)continue;
    const efforts=r.reasoning.supported_efforts;
    if(!Array.isArray(efforts)&&efforts!==null)continue;
    map.set(r.id,DEPTHS.filter(d=>d!=='auto'&&d!=='on'&&(d!=='none'||!r.reasoning.mandatory)&&(efforts===null||efforts.includes(d))));
  }return map;
}
export async function loadRouterLevels(){
  if(Date.now()-updated<3_600_000)return;
  if(!inflight)inflight=(async()=>{
    const r=await fetch('https://openrouter.ai/api/v1/models',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Error('catalog');const body=await r.json();catalog=parseRouterLevels(body.data);updated=Date.now();
  })().finally(()=>{inflight=undefined;});
  await inflight;
}
export function capabilities(c:Model):Capabilities{
  const v=depthVendor(c),raw=c.model.trim().toLowerCase(),m=raw.replace(/-\d{4}-\d\d-\d\d$/,'');
  if(v==='openrouter')return profile('router',catalog.get(raw)??[]);
  if(v==='ecnu'&&(m==='ecnu-max'||m==='ecnu-plus'))return profile('switch-effort',['none','low','high',m==='ecnu-max'?'max':'xhigh']);
  if(v==='deepseek'&&['deepseek-flash','deepseek-v4-pro','deepseek-v4-flash'].includes(m))return profile('switch-effort',['none','low','high','max']);
  if(v==='qwen'&&['qwen-plus','qwen-plus-latest','qwen-flash','qwen4-max'].includes(m))return profile('qwen-budget',['none',...levels]);
  if(v==='kimi'&&m==='kimi-k3.1-pro')return profile('effort',['low','high','max']);
  if(v==='zhipu'&&/^glm-(?:4\.[67]|5(?:\.[12])?)$/.test(m))return profile('switch',['none','on']);
  if(v==='openai'){
    if(/^(o1|o3(?:-mini)?|o4-mini)$/.test(m))return profile('effort',levels,m==='o3-mini'?[]:vision);
    if(/^gpt-5(?:-mini|-nano)?$/.test(m))return profile('effort',['minimal',...levels],vision);
    if(m==='gpt-5.1')return profile('effort',['none',...levels],vision);
    if(/^gpt-5\.(?:2|4(?:-mini|-nano)?|5)$/.test(m))return profile('effort',['none',...levels,'xhigh'],vision);
    if(/^gpt-(?:4o(?:-mini)?|4\.1(?:-mini|-nano)?)$/.test(m))return profile('default',[],vision);
  }
  if(v==='ollama'&&/^gpt-oss(?::(?:20b|120b|latest))?$/.test(m))return profile('effort',levels);
  if(v==='xai'){
    if(/^grok-3-mini(?:-fast)?$/.test(m))return profile('effort',['low','high']);
    if(m==='grok-4.3')return profile('effort',['none','low','medium']);
    if(m==='grok-4.5')return profile('effort',levels);
    if(/^grok-4\.[67]$/.test(m))return profile('effort',[...levels,'xhigh']);
  }
  if(v==='anthropic'){
    const id=m.replace(/-\d{8}$/,'');
    if(/^claude-(?:opus|sonnet)-4-6$/.test(id))return profile('adaptive',[...levels,'max'],docs);
    if(/^claude-opus-4-[78]$/.test(id))return profile('adaptive',[...levels,'xhigh','max'],docs);
    if(/^claude-(?:(?:opus|sonnet)-4(?:-5)?|haiku-4-5)$/.test(id))return profile('budget',['none',...levels],docs);
  }
  if(v==='gemini'){
    const id=m.replace(/^models\//,'');
    if(id==='gemini-2.5-pro')return profile('gemini-budget',levels,gemMedia);
    if(/^gemini-2\.5-flash(?:-lite)?$/.test(id))return profile('gemini-budget',['none',...levels],gemMedia);
    if(/^gemini-3-pro(?:-preview)?$/.test(id))return profile('level',['low','high'],gemMedia);
    if(/^gemini-3\.1-pro(?:-preview)?$/.test(id))return profile('level',levels,gemMedia);
    if(/^gemini-(?:3-flash-preview|3\.1-flash-lite(?:-preview)?|3\.6-flash|3\.5-flash-lite)$/.test(id))return profile('level',['minimal',...levels],gemMedia);
    if(/^gemini-(?:3\.8-flash|4-carbon)$/.test(id))return profile('level',levels,gemMedia);
  }
  return profile('default',[]);
}
export function reasoning(config:Model,depth:Depth='auto'):Record<string,unknown>{
  const caps=capabilities(config);
  if(depth==='auto'||!caps.depths.includes(depth))return {};
  const budget=tokenBudget(depth);
  switch(caps.mode){
    case 'effort':return {reasoning_effort:depth};
    case 'switch-effort':return depth==='none'?{thinking:{type:'disabled'}}:{thinking:{type:'enabled'},reasoning_effort:depth};
    case 'switch':return {thinking:{type:depth==='none'?'disabled':'enabled'}};
    case 'qwen-budget':return depth==='none'?{enable_thinking:false}:{enable_thinking:true,thinking_budget:budget};
    case 'budget':return depth==='none'?{thinking:{type:'disabled'}}:{thinking:{type:'enabled',budget_tokens:budget},max_tokens:budget!+4096};
    case 'adaptive':return {thinking:{type:'adaptive'},output_config:{effort:depth}};
    case 'gemini-budget':return {thinkingConfig:{thinkingBudget:budget}};
    case 'level':return {thinkingConfig:{thinkingLevel:depth.toUpperCase()}};
    case 'router':return {reasoning:{effort:depth}};
    default:return {};
  }
}
export const MODEL_CHOICES:Record<string,string[]>={
  openai:['gpt-4o-mini','gpt-4.1','gpt-5','gpt-5.1','gpt-5.2','gpt-5.4','gpt-5.5','o3','o4-mini'],
  anthropic:['claude-sonnet-4-5','claude-sonnet-4-6','claude-opus-4-6','claude-opus-4-7','claude-opus-4-8'],
  gemini:['gemini-2.5-flash','gemini-2.5-pro','gemini-3-flash-preview','gemini-3.1-pro-preview'],
  deepseek:['deepseek-flash','deepseek-v4-pro','deepseek-chat','deepseek-reasoner'],ecnu:['ecnu-max','ecnu-plus'],
  xai:['grok-3-mini','grok-4.3','grok-4.5','grok-4.6','grok-4.7'],ollama:['gpt-oss:20b','gpt-oss:120b'],
  qwen:['qwen-plus','qwen-flash','qwen4-max'],kimi:['kimi-k3.1-pro'],zhipu:['glm-4.7','glm-5','glm-5.2'],
  openrouter:['openrouter/free','openai/gpt-5.4','anthropic/claude-sonnet-4.6','deepseek/deepseek-v4-pro'],
};
