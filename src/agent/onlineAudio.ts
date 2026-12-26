/* Hublot_Cheung · Search returns descriptors. Only the selected recording is downloaded. */
export type AudioHit={name:string;url:string;page:string;credit:string;license:string};
const limit=64*1024**2;
const clean=(v:unknown)=>String(Array.isArray(v)?v.join(', '):v??'').slice(0,450);
const opts=(signal:AbortSignal):RequestInit=>({signal,credentials:'omit',referrerPolicy:'no-referrer'});
export function audioUrls(text:string){
  return [...new Set((text.match(/https?:\/\/[^\s<>"，。！？；、（）「」]+/gi)??[]).map(s=>s.replace(/[).,;!]+$/,'')))];
}
export function safeAudioUrl(value:string){
  let u:URL;try{u=new URL(value);}catch{throw Error('music.webInvalid');}
  if(u.protocol!=='https:'||u.username||u.password)throw Error('music.webInvalid');return u;
}
const names:Record<string,string>={'鋼琴':'piano','钢琴':'piano','長笛':'flute','长笛':'flute','小提琴':'violin','大提琴':'cello','萨克斯':'saxophone','薩克斯':'saxophone','吉他':'guitar','小号':'trumpet','小號':'trumpet','豎琴':'harp','竖琴':'harp'};
export function searchIntent(s:string):string|undefined{
  const m=/(?:搜[索尋寻]?|查找|找一(?:首|段|个|個)|(?:search(?:\s+(?:online|the web))?(?:\s+for)?|find)\s+)(.*)/i.exec(s);
  if(!m||audioUrls(s).length||!/(?:音[频頻訊]|录音|錄音|采样|取樣|样本|樣本|旋律|乐曲|樂曲|歌曲|音乐|音樂|搜[尋索寻]|audio|recording|sample|music|melody)/i.test(s))return;
  return m[1].replace(/(?:然[后後]|[并並且]|用[来來]|,?\s+(?:and|then)\s+)(?:.*(?:复刻|復刻|转写|轉寫|扒谱|扒譜|transcrib|recreat|rebuild).*)$/i,'').replace(/(?:公开|公開|在线|線上|网上|網上|一[首段个個]|的?(?:音频|音頻|音訊|采样|樣本|样本|录音|錄音)|\b(?:audio|recordings?|samples?)\b)/gi,' ').replace(/^[\s:：]+|[，。,.\s]+$/g,'');
}
const repo='nbrosowsky/tonejs-instruments',rev='622c2f1c32c8cfce4158ddc3eb26e518ddef37e5';
async function samples(q:string,signal:AbortSignal):Promise<AudioHit[]>{
  const r=await fetch('https://api.github.com/repos/'+repo+'/git/trees/'+rev+'?recursive=1',opts(signal));if(!r.ok)throw Error();
  const words=q.toLowerCase().split(/\s+/).filter(Boolean),paths=(await r.json()).tree as {path:string}[];
  return paths.filter(({path})=>/^samples\/[a-z-]+\/[a-g]s?\d\.mp3$/i.test(path)&&words.every(w=>path.toLowerCase().includes(w.replace('#','s')))).slice(0,5).map(({path})=>({
    name:path.split('/').slice(1).join(' · '),url:'https://raw.githubusercontent.com/'+repo+'/'+rev+'/'+path,page:'https://github.com/'+repo+'/blob/'+rev+'/sample-source-info.txt',credit:'N. Brosowsky · tonejs-instruments',license:'CC BY 3.0'}));
}
async function recordings(q:string,signal:AbortSignal):Promise<AudioHit[]>{
  const term=q.replace(/[^\p{L}\p{N} #_-]/gu,' ').trim();if(!term)return [];
  const words=term.split(/\s+/).filter(Boolean).slice(0,8);
  const query=new URLSearchParams({q:'mediatype:audio AND '+words.map(w=>'(title:"'+w+'" OR creator:"'+w+'")').join(' AND ')+' AND licenseurl:*creativecommons* AND NOT licenseurl:*nd*',output:'json',rows:'4'});
  for(const f of ['identifier','title','creator','licenseurl'])query.append('fl[]',f);
  const r=await fetch('https://archive.org/advancedsearch.php?'+query,opts(signal));if(!r.ok)throw Error();
  const docs=(await r.json()).response.docs as {identifier:string;title:string;creator?:unknown;licenseurl:string}[];
  const rows=await Promise.allSettled(docs.map(async d=>{
    const id=encodeURIComponent(d.identifier),page='https://archive.org/details/'+id,r=await fetch('https://archive.org/metadata/'+id+'/files',opts(signal));if(!r.ok)throw Error();
    const files=(await r.json()).result as {name:string;size:string;title?:string;length?:string}[];
    const first=files.filter(f=>/\.(mp3|ogg|flac|wav)$/i.test(f.name)&&+f.size>0&&+f.size<=limit).sort((a,b)=>Number(!/\.mp3$/i.test(a.name))-Number(!/\.mp3$/i.test(b.name)))[0];
    if(!first)return [];return [{name:clean(d.title)+' · '+clean(first.name),url:'https://archive.org/download/'+id+'/'+first.name.split('/').map(encodeURIComponent).join('/'),page,credit:clean(d.creator)||'Internet Archive',license:clean(d.licenseurl)}];
  }));if(rows.length&&rows.every(r=>r.status==='rejected'))throw Error();return rows.flatMap(r=>r.status==='fulfilled'?r.value:[]);
}
export async function searchAudio(input:string,signal:AbortSignal){
  let q=input.trim().slice(0,120);for(const [name,en] of Object.entries(names))q=q.replaceAll(name,' '+en+' ');q=q.trim();if(!q)throw Error('music.searchTerms');
  const s=AbortSignal.any([signal,AbortSignal.timeout(12000)]),results=await Promise.allSettled([samples(q,s),recordings(q,s)]);
  signal.throwIfAborted();if(results.every(r=>r.status==='rejected'))throw Error('music.searchFailed');
  return {hits:results.flatMap(r=>r.status==='fulfilled'?r.value:[]),partial:results.some(r=>r.status==='rejected')};
}
export async function fetchRecording(value:string,signal:AbortSignal){
  const url=safeAudioUrl(value),timeout=AbortSignal.any([signal,AbortSignal.timeout(45000)]);
  try{
    const r=await fetch(url,opts(timeout)),mime=(r.headers.get('content-type')??'').split(';')[0];
    if(!r.ok||!r.body)throw Error('music.webFetch');
    if(/html|json|text\/plain/.test(mime)&&!/\.(mp3|wav|ogg|mid|midi|flac|m4a|aac|mp4|webm|opus)$/i.test(url.pathname))throw Error('music.webPage');
    const reader=r.body.getReader();let size=0;const chunks:ArrayBuffer[]=[];
    if(Number(r.headers.get('content-length'))>limit){await reader.cancel();throw Error('music.webSize');}
    while(true){const {done,value:part}=await reader.read();if(done)break;size+=part.length;if(size>limit){await reader.cancel();throw Error('music.webSize');}chunks.push(new Uint8Array(part).buffer);}
    const b=new Blob(chunks,{type:mime}),head=new Uint8Array(await b.slice(0,64).arrayBuffer()),tag=new TextDecoder().decode(head);
    if(!size||/^\s*(?:<!doctype|<html|<\?xml|[\[{])/i.test(tag))throw Error('music.webPage');
    let name;try{name=decodeURIComponent(url.pathname.split('/').pop()||'Recording');}catch{name='Recording';}
    if(tag.startsWith('MThd')&&!/\.midi?$/i.test(name))name+='.mid';
    return {file:new File([b],name.slice(-240),{type:mime}),url:url.origin+url.pathname};
  }catch(e){signal.throwIfAborted();if(e instanceof Error&&e.message.startsWith('music.'))throw e;throw Error('music.webFetch');}
}
