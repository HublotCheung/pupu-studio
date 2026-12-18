/* Hublot_Cheung */
import { translate,type Locale } from '../i18n';
import type { AgentMessage, ChatRequest } from './types';
export function userText(m:AgentMessage):string {
  return [m.content,...(m.attachments??[]).filter(a=>a.delivery==='excerpt'&&['image','audio','pdf'].includes(a.kind)).map(a=>`[${a.name}: only a ${a.kind==='audio'?'short audio excerpt (first six seconds or less)':'reduced preview'} of the ${a.size}-byte original is supplied; sourceId=${a.sourceId}.]`),...(m.attachments??[]).filter(a=>['text','skill','midi','reference'].includes(a.kind))
    .map(a=>`[${a.kind}: ${a.name}${a.sourceId?`; sourceId=${a.sourceId}`:''}${a.delivery?`; ${a.delivery}; original=${a.size} bytes`:''}]\n${a.data}\n[/${a.kind}]`)].filter(Boolean).join('\n\n');
}
export function media(m:AgentMessage){return (m.attachments??[]).filter(a=>['image','pdf','audio'].includes(a.kind));}
export const endpoint=(base:string,path:string)=>base.endsWith(path)?base:base.endsWith('/v1')&&path.startsWith('/v1/')?base+path.slice(3):base+path;
export async function post(url:string,headers:Record<string,string>,body:unknown,req:ChatRequest){
  const c=new AbortController(),abort=()=>c.abort();const timer=setTimeout(abort,120_000);
  req.signal?.addEventListener('abort',abort,{once:true});if(req.signal?.aborted)c.abort();
  try{
    if(typeof navigator!=='undefined'&&navigator.onLine===false&&!req.bridge&&/^https?:\/\//.test(url)&&!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error(translate(req.locale,'space.offline'));
    if(!req.bridge&&typeof location!=='undefined'&&location.protocol==='https:'&&/^http:\/\//i.test(url)&&!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error(translate(req.locale,'space.mixed'));
    if(!req.bridge&&typeof location!=='undefined'&&location.hostname.endsWith('.github.io')&&url.startsWith('/'))throw Error(translate(req.locale,'space.static'));
    const r=await fetch(req.bridge??url,{method:'POST',headers:req.bridge?{...headers,'x-pupu-target':url}:headers,body:JSON.stringify(body),signal:c.signal});
    if(!r.ok&&[422,502,504].includes(r.status)){const code=await r.clone().json().then(v=>v?.error).catch(()=>null);
      if(code==='relay_upstream')throw Error(`${r.status} · ${translate(req.locale,'web.relayUpstream')}`);
      if(code==='bridge_target'||code==='bridge_upstream')throw Error(`${r.status} · ${translate(req.locale,'space.'+code)}`);}
    if(!r.ok)throw new Error(`${r.status} · ${translate(req.locale,'chat.'+([401,403].includes(r.status)?'auth':r.status===429?'quota':r.status===404?'endpoint':r.status===400||r.status===422?'params':'service'))}`);
    return await r.json();
  }catch(e){
    if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
    if(c.signal.aborted)throw Error(translate(req.locale,'chat.timeout'));
    if(e instanceof TypeError)throw Error(translate(req.locale,req.bridge?.startsWith('https://')?'web.relayDown':req.bridge?'space.bridgeDown':/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)?'space.loopback':'space.directFail'));
    if(e instanceof SyntaxError)throw Error(translate(req.locale,'chat.endpoint'));
    throw e;
  }finally{clearTimeout(timer);req.signal?.removeEventListener('abort',abort);}
}
export function invalid(locale:Locale):never{throw Error(translate(locale,'chat.invalid'));}
