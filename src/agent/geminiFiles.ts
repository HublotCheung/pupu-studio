/* Hublot_Cheung · 只有用户明确选择「发送原件」后调用，不经过工作室中转。 */
import {sourceBlob} from './fileVault';
import type {Attachment,ProviderConfig} from './types';
const root='https://generativelanguage.googleapis.com',max=2_000_000_000;
const types:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',wav:'audio/wav',mp3:'audio/mpeg',flac:'audio/flac',ogg:'audio/ogg',m4a:'audio/mp4'};
export function canUploadOriginal(a:Attachment,c:ProviderConfig){
  return !!(a.sourceId&&!a.remote&&a.size&&a.size<=max&&types[a.name.split('.').at(-1)!.toLowerCase()]&&c.provider==='gemini'&&c.apiKey.trim()&&!c.proxyUrl&&!c.hostedRelay&&!c.localBridge&&c.baseUrl.replace(/\/+$/,'')===root+'/v1beta');
}
export function validRemote(a:Attachment){
  return !!(a.remote&&a.remote.expires>Date.now()&&/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/files\/[a-zA-Z0-9_-]+$/.test(a.remote.uri));
}
export async function uploadOriginal(a:Attachment,c:ProviderConfig,signal:AbortSignal,progress:(n:number)=>void,read=sourceBlob):Promise<Attachment>{
  if(!canUploadOriginal(a,c))throw Error('chat.uploadFailed');
  const mime=types[a.name.split('.').at(-1)!.toLowerCase()],key={'x-goog-api-key':c.apiKey};
  const checked=async(url:string,init:RequestInit)=>{
    const r=await fetch(url,{...init,signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('chat.uploadFailed');return r;
  };
  const first=await checked(root+'/upload/v1beta/files',{method:'POST',headers:{...key,'Content-Type':'application/json','X-Goog-Upload-Protocol':'resumable','X-Goog-Upload-Command':'start','X-Goog-Upload-Header-Content-Length':String(a.size),'X-Goog-Upload-Header-Content-Type':mime},body:JSON.stringify({file:{display_name:a.name}})});
  const url=first.headers.get('x-goog-upload-url');if(!url||new URL(url).origin!==root)throw Error('chat.uploadFailed');
  let file:{state?:string;uri?:string;name?:string;expirationTime?:string}|undefined;
  for(let at=0;at<a.size!;at+=8*1024**2){
    signal.throwIfAborted();const end=Math.min(a.size!,at+8*1024**2),last=end===a.size;
    const r=await checked(url,{method:'POST',headers:{'Content-Type':mime,'X-Goog-Upload-Offset':String(at),'X-Goog-Upload-Command':last?'upload, finalize':'upload'},body:await read(a.sourceId!,at,end)});
    progress(Math.floor(end*100/a.size!));if(last)file=(await r.json()).file;
  }
  const expires=Date.now()+90000;
  while(file?.state==='PROCESSING'&&Date.now()<expires){
    if(!/^files\/[a-zA-Z0-9_-]+$/.test(file.name??''))throw Error('chat.uploadFailed');
    await new Promise<void>(ok=>setTimeout(ok,1200));signal.throwIfAborted();file=await (await checked(root+'/v1beta/'+file.name,{headers:key})).json();
  }
  if(file?.state!=='ACTIVE'||!file.uri)throw Error('chat.uploadFailed');
  const out:Attachment={...a,delivery:'remote',mime,kind:mime.startsWith('audio')?'audio':mime.startsWith('image')?'image':'pdf',data:'',remote:{uri:file.uri,mime,expires:Date.parse(file.expirationTime??'')||Date.now()+47*3600_000}};
  if(!validRemote(out))throw Error('chat.uploadFailed');return out;
}
