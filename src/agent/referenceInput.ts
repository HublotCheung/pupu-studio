/* Hublot_Cheung */
import {isMusicFile} from './attachments';
import type {Attachment,ChatRequest} from './types';
import {audioUrls,fetchRecording,type AudioHit} from './onlineAudio';
import {activeReference,analyzeReference,loadReference,type AnalyzeOptions} from '../audio/musicReferences';
import {sourceBlob} from './fileVault';
import type {Project} from '../core/schema';
import type {MusicMap} from '../audio/referenceAnalysis';
import {melodyMap} from '../audio/pitchedLine';

type Message={role:string;attachments?:Attachment[];referenceId?:string;hits?:AudioHit[];referenceError?:boolean;content:string};
export const clipMention=(text:string)=>/(?:所[选選]|[选選]中|[这這个個段前]|目前)\s*(?:的)?(?:音[频頻訊])?(?:片段|[选選][区區])|(?:this|selected|current) (?:audio )?(?:clip|range)/i.test(text);
export const chooseIndex=(s:string)=>{const n=/(?:第\s*([一二两兩三四五六七八九\d]+)\s*[个個条條首段份]?|(?:result|number|file|#|option)\s*(\d+))/i.exec(s);if(!n)return -1;const v=(n[1]??n[2]).replace(/[两兩]/,'二');return (/^\d+$/.test(v)?+v:'一二三四五六七八九'.indexOf(v)+1)-1;};
function pick(items:Attachment[],s:string){
  const named=items.filter(f=>s.toLowerCase().includes(f.name.toLowerCase()));if(named.length===1)return named[0];const index=chooseIndex(s);
  if(index>=0&&items[index])return items[index];if(items.length===1&&index<0)return items[0];throw Error('music.chooseSource');
}
export async function resolveMusic({text,files,prior,project,online,action,options,selected}:{
  text:string;files:Attachment[];prior:Message[];project:Project;online?:AudioHit;action:NonNullable<ChatRequest['musicAction']>;options:AnalyzeOptions;selected?:()=>Promise<{file:File;duration:number}>}){
  const urls=audioUrls(text),attached=files.filter(isMusicFile);
  const transcribe=action==='melody'||action==='accompany'?'melody':'auto',opts={...options,transcribe} satisfies AnalyzeOptions;
  if(urls.length>1||urls.length&&attached.length)throw Error('music.chooseSource');
  if(online||urls.length){const {file,url}=await fetchRecording(online?.url??urls[0],opts.signal);
    return analyzeReference(file,{...opts,origin:{url,...(online?{page:online.page,credit:online.credit,license:online.license}:{})}});}
  if(clipMention(text)&&!attached.length){if(!selected)throw Error('music.selectClip');const region=await selected();return analyzeReference(region.file,{...opts,to:region.duration});}
  let raw=attached.length?pick(attached,text):undefined,map:MusicMap|undefined;
  if(!raw){
    const last=[...prior].reverse().find(m=>m.referenceId||m.attachments?.some(isMusicFile));
    const byName=[...prior].reverse().flatMap(m=>m.attachments??[]).find(f=>isMusicFile(f)&&text.toLowerCase().includes(f.name.toLowerCase()));
    if(byName)raw=byName;
    else if(prior.at(-1)?.referenceError&&audioUrls(prior.filter(m=>m.role==='user').at(-1)?.content??'').length)throw Error('music.needReference');
    else if(/当前参考|目前參考|參考曲頁|参考曲页|reference lab|currently linked/i.test(text))map=await activeReference(project);
    else if(last?.referenceId)map=await loadReference(last.referenceId);
    else if(last?.attachments)raw=pick(last.attachments.filter(isMusicFile),text);
  }
  if(raw){const blob=await sourceBlob(raw.sourceId!);return analyzeReference(new File([blob],raw.name,{type:blob.type||raw.sourceMime}),{...opts,sourceId:raw.sourceId});}
  map??=await activeReference(project);
  if(!map)throw Error('music.needReference');
  if(map.source==='spectrum'||(map.voice&&map.source!=='periodicity'&&transcribe!=='melody')){
    if(!map.sourceId)throw Error('music.needOriginal');const blob=await sourceBlob(map.sourceId);
    return analyzeReference(new File([blob],map.name,{type:blob.type}),{...opts,sourceId:map.sourceId,origin:map.origin,from:map.sourceStart,to:map.sourceStart===undefined?undefined:map.sourceStart+map.duration});}
  return transcribe==='melody'&&!map.voice?melodyMap(map):map;
}
