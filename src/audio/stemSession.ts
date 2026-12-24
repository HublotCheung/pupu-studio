/* Hublot_Cheung */
import type {Project,Track} from '../core/schema';
import {makeId} from '../core/id';
import {createAudioClip,createMidiClip} from '../core/project';
import {decodeAudioArrayBuffer} from './loader';
import {saveUserAsset} from './userAssets';
import {analyzeReference,sourceForReference,type AnalyzeOptions} from './musicReferences';
import {reconstruct} from './referenceScore';
import type {MusicMap} from './referenceAnalysis';
import {createEmptyProject} from '../core/templates';

async function audioTrack(file:Blob,name:string,bpm:number,from=0,to?:number):Promise<Track>{
  const data=await file.arrayBuffer(),pcm=await decodeAudioArrayBuffer(data);
  const end=Math.min(to??pcm.duration,pcm.duration);if(end<=from)throw Error('desk.badRange');
  const saved=await saveUserAsset(name,data,{sampleRate:pcm.sampleRate,channels:pcm.numberOfChannels,durationSec:pcm.duration},true);
  const clip=createAudioClip(saved.id,0,(end-from)*bpm/60,{offsetBeat:from*bpm/60});
  return {id:makeId('trk'),kind:'audio',name:'A · '+name,instrument:{device:'audio.player',preset:'',params:{edition:'original'}},inserts:[],sends:[],volume:1,pan:0,mute:true,solo:false,clips:[clip]};
}
export async function includeOriginal(p:Project,m:MusicMap,from:number,to:number){
  const blob=await sourceForReference(m);if(blob.size>128*1024**2)throw Error('music.guideSize');const guide=await audioTrack(blob,m.name,p.bpm,(m.sourceStart??0)+from,(m.sourceStart??0)+to);
  return {...p,tracks:[...p.tracks.map(t=>({...t,instrument:{...t.instrument,params:{...t.instrument.params,edition:'score'}}})),guide]};
}
export const switchEdition=(p:Project,edition:'original'|'score'):Project=>({...p,tracks:p.tracks.map(t=>['original','score'].includes(String(t.instrument.params?.edition))?{...t,mute:t.instrument.params?.edition!==edition,solo:false}:t)});
/** Stem filenames identify the supplied parts; no guess about the identity of the performer. */
export async function stemSession(files:File[],opts:AnalyzeOptions,onPart:(name:string,index:number)=>void,grid?:MusicMap){
  if(files.length<1||files.length>32||files.reduce((s,f)=>s+f.size,0)>150*1024**2)throw Error('music.stemSize');
  let p:Project|undefined;for(const [i,f] of files.entries()){
    opts.signal.throwIfAborted();onPart(f.name,i);const m=await analyzeReference(f,{...opts,deep:opts.deep&&!/drums?|percussion|鼓/i.test(f.name)});
    const template=grid??m,bpm=p?.bpm??template.bpm,per=bpm/60;if(!p){p={...createEmptyProject(f.name.replace(/\.[^.]+$/,'')+' · Stems',bpm),key:template.key,scale:template.scale,timeSignature:template.meter,referenceLink:template.referenceId,tracks:[],lengthBeats:.25,sections:template.sections.map(s=>({id:makeId('sec'),name:s.label,startBeat:s.at*per,lengthBeats:(s.end-s.at)*per}))};}
    const original=await audioTrack(f,f.name,bpm),drum=/drums?|percussion|鼓/i.test(f.name);
    const parts=m.parts.filter(s=>drum?s.role==='drums':s.role!=='drums');const timed={...m,bpm,source:'basic-pitch' as const,parts};
    const pitched=parts.length?reconstruct(timed):null;if(pitched){const templateTrack=pitched.tracks[0],notes=pitched.tracks.flatMap(t=>t.clips.flatMap(c=>c.kind==='midi'?c.notes:[])).sort((a,b)=>a.startBeat-b.startBeat);
      p.tracks.push({...templateTrack,name:'B · '+f.name,kind:drum?'drum':'instrument',instrument:{...templateTrack.instrument,preset:drum?'builtin:synth-kit':/bass|贝斯|貝斯/i.test(f.name)?'builtin:lofi-bass':'builtin:warm-keys',params:{...templateTrack.instrument.params,edition:'score'}},clips:[createMidiClip(0,m.duration*per,notes)]});}
    p.tracks.push(original);p.lengthBeats=Math.max(p.lengthBeats,original.clips[0].lengthBeats);
  }opts.signal.throwIfAborted();if(!p)throw Error('music.stemSize');return p;
}
