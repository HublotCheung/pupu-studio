/* Hublot_Cheung · A lyric slot is one notated event. Times here are project beats. */
import {Midi} from '@tonejs/midi';
import type {VocalScore} from 'klatt-lf-synth/wasm';
import type {Project} from '../core/schema';
import type {Performance} from '../agent/performance';
export type GuideNote={at:number;len:number;pitch:number;velocity:number};
export type GuideLane={id:string;name:string;notes:GuideNote[]};
export type GuideSource={bpm:number;meter:number[];lanes:GuideLane[];cues:{beat:number;text:string}[]};
export const voices=['female_warm','male_bright'] as const;
export type GuideVoice=typeof voices[number];
export type GuideRow=GuideNote&{lyric:string;index:number};
export type GuidePlan={bpm:number;originBeat:number;rows:GuideRow[];score:VocalScore;duration:number;lane:string;voice:GuideVoice};
const tol=.0001;
export function projectVoiceSource(p:Project):GuideSource{
  return {bpm:p.bpm,meter:p.timeSignature,cues:p.cues??[],lanes:p.tracks.filter(t=>t.kind==='instrument').map(t=>({id:t.id,name:t.name,notes:t.clips.flatMap(c=>c.kind==='midi'?c.notes.flatMap(n=>{
    const at=c.startBeat+n.startBeat,len=Math.min(n.durationBeats,c.lengthBeats-n.startBeat,p.lengthBeats-at);
    return typeof n.pitch==='number'&&len>tol?[{at,len,pitch:n.pitch,velocity:n.velocity}]:[];}):[]).sort((a,b)=>a.at-b.at||b.pitch-a.pitch)})).filter(t=>t.notes.length)};
}
export function snapshotVoiceSource(item:Performance):GuideSource{
  const m=new Midi(new Uint8Array(item.midi)),bpm=item.score?.bpm??m.header.tempos[0]?.bpm??120;
  return {bpm,meter:item.score?.meter??m.header.timeSignatures[0]?.timeSignature??[4,4],cues:item.score?.cues??[],
    lanes:m.tracks.map((t,i)=>({id:'midi:'+i,name:t.name||t.instrument.name,notes:t.channel===9?[]:t.notes.map(n=>({at:n.time*bpm/60,len:n.duration*bpm/60,pitch:n.midi,velocity:n.velocity}))})).filter(t=>t.notes.length)};
}
export const demoLyrics='晚风掠过海面\n星光落在船边';
export function exampleVoiceSource():GuideSource{
  const pitches=[[62,66,65,69,67,64,62,62,65,67,64,62],[69,67,66,62,64,65,70,69,67,65,62,64]],at=[.5,2,3,4,5.5,7,8.5,10,11,12,13.5,15],len=[1.25,.8,.85,1.2,1.25,.8,1.25,.8,.8,1.25,1.25,2];
  return {bpm:76,meter:[4,4],cues:[],lanes:pitches.map((seq,i)=>({id:'example:'+i,name:'Tide '+(i?'B':'A'),notes:seq.map((pitch,k)=>({pitch,at:at[k],len:len[k],velocity:.76}))}))};
}
export function chooseVoiceLane(lanes:GuideLane[],preferred?:string){
  return lanes.find(l=>l.id===preferred||l.name===preferred)??lanes.find(l=>/melody|lead|vocal|主旋律|主奏|主唱/i.test(l.name))??(lanes.length===1?lanes[0]:undefined);
}
/** Keep note identities when equal pitches are struck twice. Rests have no active note. */
export function voiceLine(lane:GuideLane){
  const edges=lane.notes.flatMap((n,i)=>[{at:n.at,id:i,on:true},{at:n.at+n.len,id:i,on:false}]).sort((a,b)=>a.at-b.at||Number(a.on)-Number(b.on));
  const active=new Set<number>(),notes:GuideNote[]=[],overlaps:{at:number;end:number}[]=[];let prev=-1;
  for(let i=0;i<edges.length;){const start=edges[i].at;while(i<edges.length&&edges[i].at-start<tol){const edge=edges[i++];if(edge.on)active.add(edge.id);else active.delete(edge.id);}
    if(i===edges.length)break;const end=edges[i].at;if(active.size>1&&end-start>.005)overlaps.push({at:start,end});
    let top=-1;for(const id of active)if(top<0||lane.notes[id].pitch>lane.notes[top].pitch||lane.notes[id].pitch===lane.notes[top].pitch&&lane.notes[id].at>lane.notes[top].at)top=id;
    if(top>=0){if(prev===top)notes[notes.length-1].len=end-notes[notes.length-1].at;else notes.push({...lane.notes[top],at:start,len:end-start});}prev=top;
  }return {notes,overlaps};
}
export function lyricTime(seconds:number){const cs=Math.round(seconds*100);return `[${String(Math.floor(cs/6000)).padStart(2,'0')}:${String(Math.floor(cs/100)%60).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}]`;}
export const cueLyrics=(s:GuideSource)=>[...s.cues].sort((a,b)=>a.beat-b.beat).map(c=>lyricTime(c.beat*60/s.bpm)+c.text).join('\n');
export function lyricLines(input:string){
  if(!input.trim())throw Error('sing.needLyrics');if(input.length>6000)throw Error('sing.limit');
  const result:{time?:number;tokens:string[]}[]=[];
  for(let line of input.normalize('NFC').split(/\r?\n/)){line=line.trim();if(!line)continue;
    const stamp=/^\[(\d{1,3}):([0-5]\d(?:\.\d{1,3})?)\]/.exec(line);if(line.startsWith('[')&&!stamp)throw Error('sing.badTime');
    const time=stamp?Number(stamp[1])*60+Number(stamp[2]):undefined;line=line.slice(stamp?.[0].length??0);
    const tokens=line.match(/\p{Script=Han}|[A-Za-z]+(?:['’][A-Za-z]+)*|[-+]/gu)??[];
    const unsupported=line.replace(/\p{Script=Han}|[A-Za-z]+(?:['’][A-Za-z]+)*|[-+]|[\s\p{P}]/gu,'');
    if(unsupported||/[\[\]@]/.test(line))throw Error('sing.badLyrics');
    if(tokens.length)result.push({time,tokens});
  }if(!result.length)throw Error('sing.needLyrics');return result;
}
export function planGuide(src:GuideSource,lane:GuideLane,input:string,options:{start?:number;upper?:boolean;voice?:GuideVoice}={},line=voiceLine(lane)):GuidePlan{
  const voice=options.voice??voices[0],{notes,overlaps}=line,rows:GuideRow[]=[];let pos=(options.start??1)-1,lastWord='';
  if(!Number.isSafeInteger(pos)||pos<0||pos>=notes.length)throw Error('sing.badStart');
  for(const phrase of lyricLines(input)){
    if(phrase.time!==undefined){const target=phrase.time*src.bpm/60;
      const idx=notes.findIndex(n=>n.at>=target-.015*src.bpm/60);
      if(idx<0)throw Error('sing.tooMany');if(idx<pos)throw Error('sing.cueOverlap');pos=idx;}
    for(const lyric of phrase.tokens){
      const n=notes[pos];if(!n)throw Error('sing.tooMany');
      if((lyric==='-'||lyric==='+')&&!rows.length)throw Error('sing.continuation');
      if(lyric==='+'&&!/^[A-Za-z]/.test(lastWord))throw Error('sing.continuation');
      if(lyric!=='+'&&lyric!=='-')lastWord=lyric;
      if(!options.upper&&overlaps.some(o=>o.at<n.at+n.len-tol&&o.end>n.at+tol))throw Error('sing.chord');
      if(n.pitch<36||n.pitch>84||n.len*60/src.bpm<.045)throw Error('sing.range');
      rows.push({...n,lyric,index:++pos});if(rows.length>192)throw Error('sing.limit');
    }
  }
  const bar=src.meter[0]*4/src.meter[1],originBeat=Math.floor((rows[0].at+tol)/bar)*bar;
  const end=rows.at(-1)!.at+rows.at(-1)!.len,duration=(end-originBeat)*60/src.bpm;
  if(duration>90)throw Error('sing.limit');
  const score:VocalScore={bpm:src.bpm,timeSig:src.meter.join('/'),lang:'auto',voice,style:'pop',toneMode:'neutral',leadSilenceSec:0,tailSilenceSec:0,seed:41,notes:[]};
  let cursor=originBeat;
  for(const r of rows){if(r.at>cursor+tol)score.notes!.push({pitch:null,beats:r.at-cursor,lyric:'',breath:false});
    score.notes!.push({pitch:r.pitch,beats:r.len,lyric:r.lyric,dynamics:Math.max(.45,Math.min(1,r.velocity)),portamento:false,...(/\p{Script=Han}/u.test(r.lyric)?{lang:'zh' as const}:/^[A-Za-z]/.test(r.lyric)?{lang:'en' as const}:{})});cursor=r.at+r.len;}
  return {rows,score,originBeat,bpm:src.bpm,duration,lane:lane.name,voice};
}
