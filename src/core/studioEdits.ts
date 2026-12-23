/* Hublot_Cheung */
import {renderWindow} from '../audio/renderWindow';
import {createRng} from './generators';
import {makeId} from './id';
import {correctToScale,keyToPitchClass} from './theory';
import type {Clip,MidiClip,Note,Project} from './schema';

export type RegionMode='variation'|'humanize'|'transpose';
export interface ClipRange {trackId:string;clipId:string;from:number;to:number}
function selected(p:Project,r:ClipRange){
  const track=p.tracks.find(t=>t.id===r.trackId),clip=track?.clips.find(c=>c.id===r.clipId);
  if(!track||!clip)throw Error('desk.noClip');
  if(!Number.isFinite(r.from)||!Number.isFinite(r.to)||r.from<0||r.to>clip.lengthBeats||r.to-r.from<.0625)throw Error('desk.badRange');
  return {track,clip};
}
export function regionProject(p:Project,r:ClipRange):Project{
  const {track,clip}=selected(p,r);const from=clip.startBeat+r.from,to=clip.startBeat+r.to;
  const window=renderWindow({...p,tracks:[{...track,solo:false,mute:false,clips:[clip]}]},from,to);
  return {...window,name:`${p.name} - ${track.name}`,sections:window.sections.flatMap(s=>{
    const a=Math.max(from,s.startBeat),b=Math.min(to,s.startBeat+s.lengthBeats);
    return b>a?[{...s,startBeat:a-from,lengthBeats:b-a}]:[];
  })};
}
export function editRegion(p:Project,r:ClipRange,mode:RegionMode,seed:number,semitones=2):Project{
  const {track,clip}=selected(p,r);
  if(clip.kind!=='midi')throw Error('desk.midiOnly');
  if(!Number.isInteger(semitones)||Math.abs(semitones)>24)throw Error('desk.badRange');
  const rng=createRng(seed),notes:Note[]=[];let hits=0;
  for(const n of clip.notes){
    const a=Math.max(n.startBeat,r.from),b=Math.min(n.startBeat+n.durationBeats,r.to);
    if(a>=b){notes.push(n);continue;}hits++;
    if(n.startBeat<a)notes.push({...n,durationBeats:a-n.startBeat});
    const pitch=typeof n.pitch==='number'?mode==='variation'?correctToScale(Math.max(0,Math.min(127,n.pitch+[-5,-2,2,4,7][Math.floor(rng()*5)])),keyToPitchClass(p.key),p.scale):mode==='transpose'?Math.max(0,Math.min(127,n.pitch+semitones)):n.pitch:n.pitch;
    if(mode==='transpose'&&typeof pitch!=='number')throw Error('desk.pitchedOnly');
    const at=mode==='transpose'?a:Math.max(r.from,Math.min(b-Math.min(.001,(b-a)/2),a+(rng()-.5)*(mode==='humanize'?.085:.18)));
    notes.push({...n,id:n.startBeat<a?makeId('n'):n.id,pitch,startBeat:at,durationBeats:Math.min(r.to-at,b-a),velocity:mode==='transpose'?n.velocity:Math.min(1,Math.max(.12,n.velocity+(rng()-.5)*.22))});
    if(n.startBeat+n.durationBeats>b)notes.push({...n,id:makeId('n'),startBeat:b,durationBeats:n.startBeat+n.durationBeats-b});
  }
  if(!hits)throw Error('desk.emptyRange');
  const updated={...clip,notes:notes.sort((a,b)=>a.startBeat-b.startBeat)};
  return {...p,tracks:p.tracks.map(t=>t.id===track.id?{...t,clips:t.clips.map(c=>c.id===clip.id?updated:c)}:t)};
}
/** 从实际有声的尾部取材，写入独立变奏片段；不移动、截短或重写原来的时间线。 */
export function extendProject(p:Project,bars:number,seed:number):Project{
  if(!Number.isInteger(bars)||bars<1||bars>64)throw Error('desk.badRange');
  const voiced=p.tracks.flatMap(t=>t.clips.filter(c=>c.kind==='audio'||c.notes.length));
  if(!voiced.length)throw Error('desk.emptyRange');
  const end=p.lengthBeats,bar=p.timeSignature[0]*4/p.timeSignature[1],length=bars*bar;
  const sounding=voiced.reduce((top,c)=>Math.max(top,c.startBeat+(c.kind==='audio'?c.lengthBeats:Math.min(c.lengthBeats,c.notes.reduce((n,x)=>Math.max(n,x.startBeat+x.durationBeats),0)))),0);
  const last=Math.min(end,Math.ceil(sounding/bar)*bar),period=Math.min(4*bar,last);
  if(period<=0)throw Error('desk.emptyRange');
  const rng=createRng(seed),base=renderWindow(p,last-period,last);
  const tracks=p.tracks.map((t,i)=>{
    const extra:Clip[]=[];
    for(let off=0;off<length;off+=period)for(const c of base.tracks[i].clips){
      const len=Math.min(length-off-c.startBeat,c.lengthBeats);if(len<=0)continue;
      const head={id:makeId('clip'),startBeat:end+off+c.startBeat,lengthBeats:len};
      if(c.kind==='audio')extra.push({...c,...head});
      else {const notes=c.notes.filter(n=>n.startBeat<len).map(n=>({...n,id:makeId('n'),durationBeats:Math.min(len-n.startBeat,n.durationBeats),velocity:Math.min(1,Math.max(.12,n.velocity*(.86+rng()*.24))),pitch:typeof n.pitch==='number'&&rng()<.24?correctToScale(Math.min(127,n.pitch+2),keyToPitchClass(p.key),p.scale):n.pitch}));if(notes.length)extra.push({...c,...head,notes});}
    }
    return {...t,clips:[...t.clips,...extra]};
  });
  return {...p,tracks,lengthBeats:end+length,sections:[...p.sections,{id:makeId('sec'),name:'outro',startBeat:end,lengthBeats:length}]};
}
export function withMelody(p:Project,clip:MidiClip,name:string):Project{
  const track=p.tracks.find(t=>t.kind==='instrument');if(!track||!clip.notes.length)throw Error('desk.emptyRange');
  const imported={...clip,id:makeId('clip'),startBeat:0,notes:clip.notes.map(n=>({...n,id:makeId('n')}))};
  const lead=p.tracks.find(t=>t.name==='Lead');
  const melody={...(lead??track),id:lead?.id??makeId('trk'),name,solo:false,mute:false,pan:0,inserts:[],sends:[],clips:[imported]};
  return {...p,lengthBeats:Math.max(p.lengthBeats,imported.lengthBeats),tracks:lead?p.tracks.map(t=>t===lead?melody:t):[...p.tracks,melody]};
}
