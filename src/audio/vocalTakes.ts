/* Hublot_Cheung */
import {addClip,addTrack,createAudioClip} from '../core/project';
import type {Project} from '../core/schema';
import {readItem,writeItem} from '../core/workspaceDb';
import {getUserAssetRecord,saveUserAsset} from './userAssets';
import type {GuidePlan,GuideRow,GuideVoice} from './vocalScore';
export type VocalTake={asset:string;owner:string;name:string;lane:string;bpm:number;meter?:number[];originBeat:number;duration:number;voice:GuideVoice;rows:(GuideRow&{phonetic:string})[];anchor:'project'|'seconds'};
type Render={wav:ArrayBuffer;rate:number;duration:number;labels:{phonetic:string;at:number;pitch:number|null}[]};
export async function renderGuide(plan:GuidePlan,owner:string,name:string,anchor:VocalTake['anchor'],signal:AbortSignal,phase?:(phase:string)=>void):Promise<VocalTake>{
  signal.throwIfAborted();phase?.('sing.loading');const worker=new Worker(new URL('./vocal.worker.ts',import.meta.url),{type:'module'});
  const r=await new Promise<Render>((ok,no)=>{
    const cleanup=()=>{worker.terminate();signal.removeEventListener('abort',abort);};
    const abort=()=>{cleanup();no(new DOMException('Cancelled','AbortError'));};signal.addEventListener('abort',abort,{once:true});
    worker.onmessageerror=worker.onerror=()=>{cleanup();no(Error('sing.failed'));};worker.onmessage=({data})=>{
      if(data.phase){phase?.('sing.rendering');return;}cleanup();if(data.error)no(Error('sing.failed'));else ok(data);
    };worker.postMessage({score:plan.score});
  });
  signal.throwIfAborted();if(r.labels.length!==plan.rows.length||Math.abs(r.duration-plan.duration)>.04||
    r.labels.some((l,i)=>l.pitch!==plan.rows[i].pitch||Math.abs(l.at-(plan.rows[i].at-plan.originBeat)*60/plan.bpm)>.025))throw Error('sing.failed');
  const asset=await saveUserAsset(name,r.wav,{sampleRate:r.rate,channels:1,durationSec:r.duration},true);
  signal.throwIfAborted();const take:VocalTake={asset:asset.id,owner,name,lane:plan.lane,bpm:plan.bpm,meter:plan.score.timeSig?.split('/').map(Number),originBeat:plan.originBeat,duration:r.duration,voice:plan.voice,anchor,rows:plan.rows.map((n,i)=>({...n,phonetic:r.labels[i].phonetic}))};
  await writeItem('vocal:last:'+owner,take);return take;
}
export const lastGuide=(owner:string)=>readItem<VocalTake>('vocal:last:'+owner);
export async function takeWav(t:VocalTake){const a=await getUserAssetRecord(t.asset);if(!a)throw Error('sing.missing');return new Blob([a.data],{type:'audio/wav'});}
export function placeGuide(p:Project,t:VocalTake){
  if(t.owner!==p.id||t.anchor==='project'&&Math.abs(t.bpm-p.bpm)>.001)throw Error('sing.changed');
  if(p.tracks.some(tr=>tr.clips.some(c=>c.kind==='audio'&&c.assetId===t.asset)))throw Error('sing.already');
  const start=t.originBeat*p.bpm/t.bpm,len=t.duration*p.bpm/60,clip=createAudioClip(t.asset,start,len);
  const next=addTrack(p,{name:t.name,kind:'audio',device:'drum.sampler',preset:'builtin:synth-kit'}),track=next.tracks.at(-1)!;
  return {project:{...addClip(next,track.id,clip),lengthBeats:Math.max(p.lengthBeats,start+len)},track:track.id,clip:clip.id};
}
