/* Hublot_Cheung */
import {Midi} from '@tonejs/midi';
import {inferKey,inferChord,form,type MusicMap,type Part,type EventNote} from './referenceAnalysis';
import {createEmptyProject} from '../core/templates';
import {makeId} from '../core/id';
import {createMidiClip} from '../core/project';
import type {Project,Track} from '../core/schema';

export function midiMap(data:ArrayBuffer,name:string):MusicMap{
  const midi=new Midi(data),duration=midi.duration;if(!(duration>0))throw Error('music.silent');
  const bpm=Math.max(40,Math.min(240,midi.header.tempos[0]?.bpm??120)),sig=midi.header.timeSignatures[0]?.timeSignature??[4,4],meter:[number,number]=[sig[0],sig[1]];
  const parts:Part[]=midi.tracks.filter(t=>t.notes.length).map(t=>({name:t.name||t.instrument.name,program:t.instrument.number,channel:t.channel,role:t.instrument.percussion?'drums':t.instrument.family==='bass'?'bass':t.notes.reduce((a,n)=>a+n.midi,0)/t.notes.length>65?'lead':'harmony',
    notes:t.notes.map(n=>({at:n.time,len:n.duration,pitch:n.midi,velocity:n.velocity})).filter(n=>n.len>0)}));
  const bar=meter[0]*4/meter[1]*60/bpm,count=Math.ceil(duration/bar),chromas=Array.from({length:count},()=>Array(12).fill(0) as number[]),energy=Array(count).fill(0) as number[],all=Array(12).fill(0) as number[],wave=Array(160).fill(0) as number[];
  for(const p of parts)for(const n of p.notes){
    for(let i=Math.max(0,Math.floor(n.at/bar));i<count&&i*bar<n.at+n.len;i++){const v=n.velocity*Math.max(0,Math.min(n.at+n.len,(i+1)*bar)-Math.max(n.at,i*bar));energy[i]+=v;if(p.role!=='drums'){chromas[i][n.pitch%12]+=v;all[n.pitch%12]+=v;}}
    wave[Math.min(159,Math.floor(n.at/duration*160))]+=n.velocity;}
  const detected=inferKey(all),signature=midi.header.keySignatures[0],written=signature&&typeof signature.key==='string'&&/^[A-G][b#]?$/.test(signature.key)?signature:undefined;
  const sections=form(energy,chromas,bar,duration);const markers=midi.header.meta.filter(m=>m.type==='marker').map(m=>({at:midi.header.ticksToSeconds(m.ticks),s:m.text.toLowerCase()})).filter(m=>m.at<duration&&/intro|verse|chorus|bridge|outro/.test(m.s)).sort((a,b)=>a.at-b.at);
  const declared=written?(written.scale==='minor'?['Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#','G#','D#','A#'][['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'].indexOf(written.key)]:written.key):undefined;
  return {source:'midi',name,duration,bpm,meter,tempoEvents:midi.header.tempos.length,tempoConfidence:midi.header.tempos.length?1:0,beatOffset:0,...detected,...(declared?{key:declared,scale:written!.scale==='minor'?'minor':'major',keyConfidence:1}:{}),parts,
    chords:chromas.flatMap((c,i)=>c.some(x=>x>0)?[inferChord(c,i*bar,Math.min(duration,(i+1)*bar))]:[]),sections:markers.length?markers.map((m,i)=>({at:m.at,end:markers[i+1]?.at??duration,label:m.s.match(/intro|verse|chorus|bridge|outro/)![0] as typeof sections[number]['label'],energy:energy[Math.floor(m.at/bar)]??0})):sections,wave};
}
export const drumPad=(n:number)=>n===35||n===36?'kick':n===38||n===40?'snare':n===39?'clap':[46,49,51,57].includes(n)?'openhat':[42,44].includes(n)?'hat':n>=41&&n<=50?'tom':'perc';
export function reconstruct(ref:MusicMap,from=0,to=ref.duration):Project{
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from||to>ref.duration+.00001)throw Error('desk.badRange');
  const per=ref.bpm/60,beats=(to-from)*per,p=createEmptyProject(ref.name.replace(/\.[^.]+$/,'')+' · Score',ref.bpm);
  const harmony:Part[]=(ref.source==='spectrum'&&ref.chords.length)?[{name:'Chord estimate',role:'harmony',notes:ref.chords.filter(c=>c.confidence>.035).flatMap(c=>[0,c.minor?3:4,7].map(i=>({pitch:48+c.root+i,at:c.at,len:c.end-c.at,velocity:.44})))}]:[];
  const tracks:Track[]=[];
  for(const part of [...ref.parts,...harmony]){
    const drum=part.role==='drums',notes=part.notes.flatMap(n=>{const a=Math.max(n.at,from),b=Math.min(n.at+n.len,to);return b>a?[{id:makeId('n'),pitch:n.pitch,startBeat:(a-from)*per,durationBeats:(b-a)*per,velocity:n.velocity}]:[];});
    if(!notes.length)continue;
    tracks.push({id:makeId('trk'),name:part.name,kind:drum?'drum':'instrument',instrument:{device:drum?'drum.sampler':'synth.subtractive',preset:drum?'builtin:synth-kit':part.role==='bass'?'builtin:lofi-bass':part.role==='lead'?'builtin:lofi-pluck':'builtin:warm-keys',params:{gmProgram:part.program??0,gmChannel:part.channel??(drum?9:tracks.length%9)}},inserts:[],sends:[],volume:part.role==='harmony'?.58:.77,pan:0,mute:false,solo:false,clips:[createMidiClip(0,beats,notes)]});
  }
  if(!tracks.length)throw Error('desk.emptyRange');
  return {...p,key:ref.key,scale:ref.scale,timeSignature:ref.meter,lengthBeats:beats,tracks,
    sections:ref.sections.flatMap(s=>{const a=Math.max(s.at,from),b=Math.min(s.end,to);return b>a?[{id:makeId('sec'),name:s.label,startBeat:(a-from)*per,lengthBeats:(b-a)*per}]:[]})};
}
export function assignPolyphonic(map:MusicMap,notes:EventNote[]):MusicMap{
  if(!notes.length)throw Error('music.noNeuralNotes');
  const parts:Part[]=[{name:'Low register',role:'bass',notes:[]},{name:'Inner voices',role:'harmony',notes:[]},{name:'Upper voice',role:'lead',notes:[]}],ordered=[...notes].sort((a,b)=>a.at-b.at||b.pitch-a.pitch);
  let held:EventNote[]=[];
  for(let i=0;i<ordered.length;){let j=i+1;while(j<ordered.length&&ordered[j].at-ordered[i].at<.045)j++;
    const group=ordered.slice(i,j);held=held.filter(n=>n.at+n.len>group[0].at+.04);
    const top=Math.max(...group.map(n=>n.pitch),...held.map(n=>n.pitch));
    for(const n of group){parts[n.pitch<53?0:n.pitch===top?2:1].notes.push(n);}held.push(...group);i=j;}
  return {...map,source:'basic-pitch',parts:[...parts.filter(p=>p.notes.length),...map.parts.filter(p=>p.role==='drums')]};
}
