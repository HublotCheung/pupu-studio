/* Hublot_Cheung */
import type {Project,Track} from './schema';
import {makeId} from './id';
type Voice=Pick<Track,'instrument'|'inserts'|'volume'|'pan'>;
export interface SoundProfile {id:string;name:string;bpm:number;key:string;scale:Project['scale'];packs:string[];voices:Partial<Record<string,Voice>>}
function role(t:Track){
  if(t.kind==='drum')return 'drums';if(t.kind!=='instrument')return '';
  return /bass|贝斯|貝斯/i.test(t.name)?'bass':/key|rhodes|piano|键|鍵|琴/i.test(t.name)?'keys':/lead|flute|pan|旋律/i.test(t.name)?'lead':'other';
}
export function captureSound(p:Project):SoundProfile{
  const voices:SoundProfile['voices']={};for(const t of p.tracks){const r=role(t);if(!r||voices[r])continue;voices[r]=structuredClone({instrument:t.instrument,inserts:t.inserts,volume:t.volume,pan:t.pan});}
  return {id:makeId('sound'),name:p.name,key:p.key,scale:p.scale,bpm:p.bpm,packs:[...p.usedPacks],voices};
}
export function dressTake(p:Project,profile:SoundProfile):Project{
  return {...p,usedPacks:[...new Set([...p.usedPacks,...profile.packs])],tracks:p.tracks.map(t=>{
    const voice=profile.voices[role(t)];return voice?{...t,...structuredClone(voice),inserts:voice.inserts.map(s=>({...structuredClone(s),id:makeId('fx')}))}:t;
  })};
}
