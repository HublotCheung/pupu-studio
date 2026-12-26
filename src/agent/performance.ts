/* Hublot_Cheung · Local, inspectable handoff: never uploads or queues a paid job. */
import {create} from 'zustand';
import {multitrackMidi} from '../audio/referenceMidi';
import type {Project} from '../core/schema';
import {makeId} from '../core/id';
export type Performance={id:string;owner:string;name:string;style:string;lyrics:string;midi:Uint8Array;notes:number};
export const wantsPerformance=(text:string)=>/(?:把|将|將|为|為|给|給).{0,20}(?:这首|這首|工程|乐谱|樂譜).{0,32}(?:演唱版|演唱成品|人声版|人聲版)|(?:准备|準備|制作|製作|生成)(?:一[个個])?(?:云端|雲端)?演唱版|(?:produce|render|prepare|turn|make).{0,38}(?:this|the current|my) (?:song|score|project).{0,42}(?:sung|vocal|performance)|(?:prepare|render) (?:a |the )?(?:vocal|sung) (?:version|performance)/i.test(text);
export function makePerformance(p:Project,direction:string):Performance{
  const notes=p.tracks.reduce((n,t)=>n+t.clips.reduce((a,c)=>a+(c.kind==='midi'?c.notes.length:0),0),0);if(!notes)throw Error('music.noSessionNotes');
  return {id:makeId('performance'),owner:p.id,name:p.name,style:(p.key+' '+p.scale+', '+p.bpm+' BPM. '+direction).slice(0,1000),lyrics:(p.cues??[]).slice().sort((a,b)=>a.beat-b.beat).map(c=>c.text).join('\n').slice(0,3000),midi:new Uint8Array(multitrackMidi(p)),notes};
}
export const usePerformance=create<{item?:Performance}>(()=>({}));
