/* Hublot_Cheung · Local, inspectable handoff: never uploads or queues a paid job. */
import {create} from 'zustand';
import {multitrackMidi} from '../audio/referenceMidi';
import type {Project} from '../core/schema';
import {makeId} from '../core/id';
import {requestIntent} from './intent';
import type {VocalTake} from '../audio/vocalTakes';
import type {Attachment} from './types';
export type Performance={id:string;owner:string;name:string;style:string;lyrics:string;midi:Uint8Array;notes:number;
  score?:{bpm:number;key:string;meter:[number,number];cues:{beat:number;seconds:number;text:string}[]};
  guide?:{lyrics:string;lane?:string;upper:boolean;anchor:VocalTake['anchor'];take?:VocalTake}};
export const wantsPerformance=(text:string)=>/(?:把|将|將|为|為|给|給).{0,20}(?:这首|這首|工程|乐谱|樂譜).{0,32}(?:演唱版|演唱成品|人声版|人聲版)|(?:准备|準備|制作|製作|生成)(?:一[个個])?(?:云端|雲端)?演唱版|(?:produce|render|prepare|turn|make).{0,38}(?:this|the current|my) (?:song|score|project).{0,42}(?:sung|vocal|performance)|(?:prepare|render) (?:a |the )?(?:vocal|sung) (?:version|performance)/i.test(text);
export function makePerformance(p:Project,direction:string):Performance{
  const notes=p.tracks.reduce((n,t)=>n+t.clips.reduce((a,c)=>a+(c.kind==='midi'?c.notes.length:0),0),0);if(!notes)throw Error('music.noSessionNotes');
  const cues=(p.cues??[]).slice().sort((a,b)=>a.beat-b.beat).map(({beat,text})=>({beat,seconds:beat*60/p.bpm,text}));
  return {id:makeId('performance'),owner:p.id,name:p.name,style:(p.key+' '+p.scale+', '+p.bpm+' BPM. '+direction).slice(0,1000),
    lyrics:cues.map(c=>c.text).join('\n'),midi:new Uint8Array(multitrackMidi(p)),notes,score:{bpm:p.bpm,key:p.key+' '+p.scale,meter:p.timeSignature,cues}};
}
export const usePerformance=create<{item?:Performance}>(()=>({}));
export function guideRequest(prompt:string){
  const parts=prompt.split(/(?:歌词|歌詞|lyrics)\s*[:：]/i),command=parts[0].trim();
  const active=/试唱|試唱|导唱|導唱|唱出|唱[一这這起给給]|[按跟照].{0,16}(?:旋律|乐谱|樂譜|音符).{0,10}唱|(?:生成|制作|製作|做成|渲染).{0,12}(?:人[声聲]|演唱|歌唱)(?:版|成品)|\bsing\b|\b(?:synthesize|render|generate) (?:a |the )?vocal guide|\b(?:make|render|generate|create|produce).{0,36}(?:sung|vocal) (?:version|performance)/i.test(command)
    &&!/(?:不要|不必|别|別|don't|do not)\s*(?:再)?(?:试唱|試唱|唱|sing)/i.test(command)&&requestIntent(command)!=='advice';
  return {active,command,lyrics:parts.length>1?parts.slice(1).join(' ').trim().replace(/^[「“"]|[」”"]$/g,''):undefined};
}
export const localPerformance=(prompt:string)=>guideRequest(prompt).active||wantsPerformance(prompt)&&requestIntent(prompt)!=='advice';
export const isLyricFile=(f:Attachment)=>f.kind==='text'&&/\.(?:lrc|txt)$/i.test(f.name);
export function attachedLyrics(files:Attachment[],command:string){
  const matches=files.filter(isLyricFile);if(!matches.length)return;
  const selected=matches.filter(f=>command.toLowerCase().includes(f.name.toLowerCase()));const f=selected.length===1?selected[0]:matches.length===1?matches[0]:undefined;
  if(!f)throw Error('sing.chooseLyrics');if(f.data.length>6000||f.delivery==='excerpt')throw Error('sing.limit');
  return f.data.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>!/^\[(?:ti|ar|al|by|re|ve):[^\]]*\]\s*$/i.test(l)).join('\n').trim();
}
