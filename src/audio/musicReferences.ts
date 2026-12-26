/* Hublot_Cheung */
import {sourceBlob,storeSource,checkSize,removeSource} from '../agent/fileVault';
import {readItem,writeItem,listItems,deleteItem} from '../core/workspaceDb';
import {makeId} from '../core/id';
import {appUrl} from '../core/paths';
import {chordLabel,type MusicMap} from './referenceAnalysis';
import {midiMap} from './referenceScore';
import {melodyMap} from './pitchedLine';
export type AnalysisPhase='decode'|'analyze'|'store';
export interface ReferenceMeta{id:string;name:string;source:MusicMap['source'];duration:number;time:number}
export type AnalyzeOptions={deep?:boolean;transcribe?:'melody'|'auto';origin?:MusicMap['origin'];from?:number;to?:number;sourceId?:string;signal:AbortSignal;progress?:(phase:AnalysisPhase,n:number)=>void};
export const listReferences=async()=>(await listItems<ReferenceMeta>('score-index:')).sort((a,b)=>b.time-a.time);
export const loadReference=(id:string)=>readItem<MusicMap>('score-data:'+id);
export const bindReference=(projectId:string,ref:string|null)=>writeItem('score-active:'+projectId,ref??'');
export async function activeReference(project:{id:string;referenceLink?:string}){
  const id=await readItem<string>('score-active:'+project.id)??project.referenceLink;return id?loadReference(id):undefined;
}
export async function forgetReference(id:string){await deleteItem('score-index:'+id);await deleteItem('score-data:'+id);}
export async function updateReference(map:MusicMap){if(map.referenceId)await writeItem('score-data:'+map.referenceId,map);}
async function decodeWindow(file:Blob,opts:AnalyzeOptions){
  const {Input,BlobSource,AudioBufferSink,MP3,WAVE,OGG,FLAC,WEBM,MP4,ADTS}=await import('mediabunny');
  const input=new Input({source:new BlobSource(file),formats:[MP3,WAVE,OGG,FLAC,WEBM,MP4,ADTS]});
  const rate=22050;
  try{opts.signal.throwIfAborted();const track=await input.getPrimaryAudioTrack();if(!track)throw Error('music.decodeFail');
    const origin=await track.getFirstTimestamp(),total=(await input.computeDuration([track]))-origin;
    const from=opts.from??0,to=opts.to??total;
    if(!Number.isFinite(total)||!Number.isFinite(to)||!Number.isFinite(from)||from<0||to>total+.05||to<=from)throw Error('desk.badRange');
    if(to-from>1200)throw Error('music.windowLimit');
    const pcm=new Float32Array(Math.ceil((Math.min(to,total)-from)*rate));
    let processed=0;
    for await(const {timestamp,buffer} of new AudioBufferSink(track).buffers(origin+from,origin+to)){
      opts.signal.throwIfAborted();const start=(timestamp-origin-from)*rate,first=Math.max(0,Math.ceil(start)),end=Math.min(pcm.length,Math.ceil(start+buffer.duration*rate));
      const all=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i)),ratio=buffer.sampleRate/rate;
      const group=Math.max(1,Math.round(buffer.sampleRate*.02)),mix=Array.from({length:Math.ceil(buffer.length/group)},(_,i)=>{
        if(all.length!==2)return all;let mid=0,p0=0,p1=0;
        for(let j=i*group;j<Math.min(buffer.length,(i+1)*group);j+=7){const a=all[0][j],b=all[1][j];mid+=(a+b)**2;p0+=a*a;p1+=b*b;}
        return mid<(p0+p1)*.15?[all[p0>=p1?0:1]]:all;});
      for(let i=first;i<end;i++){
        const left=Math.max(0,Math.floor((i-start)*ratio)),right=Math.min(buffer.length,Math.max(left+1,Math.floor((i+1-start)*ratio)));let v=0;
        const chans=mix[Math.floor(left/group)]??all;for(const ch of chans)for(let j=left;j<right;j++)v+=ch[j];if(right>left)pcm[i]=v/(right-left)/chans.length;
      }
      if(end-processed>rate/2){processed=end;opts.progress?.('decode',end/pcm.length);}
    }return {pcm,from,total};
  }finally{input.dispose();}
}
async function workerMap(pcm:Float32Array,name:string,opts:AnalyzeOptions){
  opts.signal.throwIfAborted();const worker=new Worker(new URL('./reference.worker.ts',import.meta.url),{type:'module'});
  try{return await new Promise<MusicMap>((ok,no)=>{
    const abort=()=>no(new DOMException('Cancelled','AbortError'));opts.signal.addEventListener('abort',abort,{once:true});
    worker.onerror=e=>{opts.signal.removeEventListener('abort',abort);no(Error(e.message||'music.failed'));};
    worker.onmessage=e=>{if(typeof e.data.progress==='number'){opts.progress?.('analyze',e.data.progress);return;}opts.signal.removeEventListener('abort',abort);
      e.data.map?ok(e.data.map):no(Error(String(e.data.error??'music.failed')));};
    const model=new URL(appUrl('models/basic-pitch/model.json'),location.href).href;
    worker.postMessage({pcm,name,deep:!!opts.deep,transcribe:opts.transcribe,model},[pcm.buffer as ArrayBuffer]);
  });}finally{worker.terminate();}
}
export async function analyzeReference(file:File,opts:AnalyzeOptions):Promise<MusicMap>{
  checkSize(file.size);opts.signal.throwIfAborted();opts.progress?.('decode',0);
  let map:MusicMap;
  if(/\.(mid|midi)$/i.test(file.name)){
    if(file.size>32*1024**2)throw Error('music.midiLimit');map=midiMap(await file.arrayBuffer(),file.name);if(opts.transcribe==='melody')map=melodyMap(map);
  }else{const {pcm,from,total}=await decodeWindow(file,opts);opts.progress?.('analyze',0);map=await workerMap(pcm,file.name,opts);map.sourceStart=from;map.originalDuration=total;}
  opts.signal.throwIfAborted();opts.progress?.('store',0);
  const sourceId=opts.sourceId??(await storeSource(file,opts.signal,p=>opts.progress?.('store',p/100))).id;
  const id=makeId('reference');map={...map,sourceId,referenceId:id,...(opts.origin?{origin:opts.origin}:{})};
  try{opts.signal.throwIfAborted();await writeItem('score-data:'+id,map);await writeItem('score-index:'+id,{id,name:file.name,duration:map.duration,source:map.source,time:Date.now()} satisfies ReferenceMeta);}
  catch(e){await forgetReference(id);if(!opts.sourceId)await removeSource(sourceId);throw e;}return map;
}
export async function sourceForReference(map:MusicMap){if(!map.sourceId)throw Error('chat.sourceMissing');return sourceBlob(map.sourceId);}
export function referenceEvidence(m:MusicMap){
  return {name:m.name,method:m.source,durationSeconds:+m.duration.toFixed(2),analyzedFromSeconds:m.sourceStart??0,bpm:m.bpm,tempoConfidence:+m.tempoConfidence.toFixed(2),key:m.key+' '+m.scale,keyCandidates:m.keyCandidates,confidence:+m.keyConfidence.toFixed(2),meter:m.meter,beatOffsetSeconds:m.beatOffset,
    parts:m.parts.map(p=>({name:p.name,role:p.role,notes:p.notes.length,example:p.notes.slice(0,6).map(n=>[n.pitch,+n.at.toFixed(2),+n.len.toFixed(2)])})),
    harmony:m.chords.slice(0,40).map(c=>[+c.at.toFixed(2),chordLabel(c)]),sections:m.sections.map(s=>[s.label,+s.at.toFixed(2),+s.end.toFixed(2),+s.energy.toFixed(2)])};
}
