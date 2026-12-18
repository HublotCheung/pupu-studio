/* Hublot_Cheung · 只有明确点击授权才打开服务商页面；金钥不经过回调 URL。 */
import {appUrl} from '../core/paths';
const url64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function authorizeRouter(signal:AbortSignal):Promise<string>{
  const popup=window.open('about:blank','_blank','popup,width=560,height=720');
  if(!popup)throw Error('web.popup');
  popup.opener=null;
  const nonce=crypto.randomUUID(),channel=new BroadcastChannel('pupu-router-'+nonce);
  try{
    const verifier=url64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge=url64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    const callback=new URL(appUrl('connect/router-return.html'),location.origin);callback.searchParams.set('session',nonce);
    const url=new URL('https://openrouter.ai/auth');url.search=new URLSearchParams({callback_url:callback.href,code_challenge:challenge,code_challenge_method:'S256'}).toString();
    const code=await new Promise<string>((ok,fail)=>{
      const timeout=setTimeout(()=>end('',Error('web.authFail')),180000);
      function stop(){end('',new DOMException('Cancelled','AbortError'));}
      function end(value:string,err?:Error){clearTimeout(timeout);signal.removeEventListener('abort',stop);channel.onmessage=null;err?fail(err):ok(value);}
      signal.addEventListener('abort',stop,{once:true});if(signal.aborted){stop();return;}
      channel.onmessage=e=>{if(typeof e.data?.code==='string'&&e.data.code.length>0)end(e.data.code);else end('',Error('web.authFail'));};
      popup.location.replace(url.href);
    });
    const r=await fetch('https://openrouter.ai/api/v1/auth/keys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,code_verifier:verifier,code_challenge_method:'S256'}),signal,credentials:'omit'});
    const data=await r.json();if(!r.ok||typeof data.key!=='string'||!data.key.trim())throw Error('web.authFail');return data.key;
  }finally{channel.close();try{popup.close();}catch{/* 窗口可能已由用户关闭。 */}}
}
