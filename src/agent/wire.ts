/* Hublot_Cheung */
import { translate,type Locale } from '../i18n';
import type { AgentMessage, ChatRequest } from './types';
export function userText(m:AgentMessage):string {
  return [m.content,...(m.attachments??[]).filter(a=>['text','skill','midi'].includes(a.kind))
    .map(a=>`[${a.kind}: ${a.name}]\n${a.data}\n[/${a.kind}]`)].filter(Boolean).join('\n\n');
}
export function media(m:AgentMessage){return (m.attachments??[]).filter(a=>['image','pdf','audio'].includes(a.kind));}
export const endpoint=(base:string,path:string)=>base.endsWith(path)?base:base.endsWith('/v1')&&path.startsWith('/v1/')?base+path.slice(3):base+path;
export async function post(url:string,headers:Record<string,string>,body:unknown,req:ChatRequest){
  const c=new AbortController(),abort=()=>c.abort();const timer=setTimeout(abort,120_000);
  req.signal?.addEventListener('abort',abort,{once:true});if(req.signal?.aborted)c.abort();
  try{
    const r=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:c.signal});
    if(!r.ok)throw new Error(`${r.status} · ${translate(req.locale,'chat.'+([401,403].includes(r.status)?'auth':r.status===429?'quota':r.status===404?'endpoint':r.status===400||r.status===422?'params':'service'))}`);
    return await r.json();
  }catch(e){
    if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
    if(c.signal.aborted)throw Error(translate(req.locale,'chat.timeout'));
    if(e instanceof TypeError)throw Error(translate(req.locale,'chat.network'));
    if(e instanceof SyntaxError)throw Error(translate(req.locale,'chat.endpoint'));
    throw e;
  }finally{clearTimeout(timer);req.signal?.removeEventListener('abort',abort);}
}
export function invalid(locale:Locale):never{throw Error(translate(locale,'chat.invalid'));}
