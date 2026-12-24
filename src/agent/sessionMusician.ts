/* Hublot_Cheung · Read actual timeline notes before writing a matching part. */
import {form,inferChord,inferKey,type MusicMap,type Part} from '../audio/referenceAnalysis';
import {produceReference,reportText} from './referenceProducer';
import type {Project} from '../core/schema';
import {makeId} from '../core/id';
import type {Locale} from '../i18n';
export function sessionMap(p:Project):MusicMap{
  const per=60/p.bpm,bar=p.timeSignature[0]*4/p.timeSignature[1],bars=Math.ceil(p.lengthBeats/bar),all=new Array(12).fill(0),energy=new Array(bars).fill(0),chromas=Array.from({length:bars},()=>new Array(12).fill(0)),wave=new Array(120).fill(0);
  const parts:Part[]=[];for(const track of p.tracks){if(track.mute||p.tracks.some(t=>t.solo)&&!track.solo)continue;const role=track.kind==='drum'?'drums':/bass|贝斯|貝斯/i.test(track.name)?'bass':/lead|旋律|melody/i.test(track.name)?'lead':'harmony';
    const notes:Part['notes']=[];for(const c of track.clips){if(c.kind!=='midi')continue;for(const n of c.notes){const pitch=typeof n.pitch==='number'?n.pitch:({kick:36,snare:38,clap:39,hat:42,openhat:46,perc:45,tom:41}[n.pitch]??42);
      const at=c.startBeat+n.startBeat,end=Math.min(p.lengthBeats,c.startBeat+c.lengthBeats,at+n.durationBeats);if(end<=at)continue;
      notes.push({pitch,at:at*per,len:(end-at)*per,velocity:n.velocity});
      wave[Math.min(119,Math.floor(at/p.lengthBeats*120))]+=n.velocity;
      for(let b=Math.floor(at/bar);b<bars&&b*bar<end;b++){const w=(Math.min(end,(b+1)*bar)-Math.max(at,b*bar))*n.velocity;energy[b]+=w;if(role!=='drums'){all[pitch%12]+=w;chromas[b][pitch%12]+=w;}}
    }}if(notes.length)parts.push({name:track.name,role,notes});}
  if(!parts.length)throw Error('music.noSessionNotes');
  return {source:'midi',name:p.name,duration:p.lengthBeats*per,bpm:p.bpm,beatOffset:0,tempoConfidence:1,...inferKey(all),meter:p.timeSignature,parts,chords:chromas.flatMap((c,i)=>c.some(v=>v>0)?[inferChord(c,i*bar*per,Math.min(p.lengthBeats,(i+1)*bar)*per)]:[]),
    sections:p.sections.length?p.sections.map(s=>({at:s.startBeat*per,end:(s.startBeat+s.lengthBeats)*per,label:s.name,energy:Math.min(1,(energy[Math.floor(s.startBeat/bar)]??0)/(Math.max(...energy)||1))})):form(energy,chromas,bar*per,p.lengthBeats*per),wave};
}
export function sessionReport(p:Project,l:Locale){const m=sessionMap(p),audio=p.tracks.filter(t=>t.clips.some(c=>c.kind==='audio')).length;return `${reportText(m,l)}\n${l==='en'?'Project key / audio lanes not transcribed':'工程调性 / 未转写的音频轨'}: ${p.key} ${p.scale} / ${audio}`;}
export function matchingPart(p:Project,role:'bass'|'lead'|'drums'|'harmony',seed:number){
  const map=sessionMap(p);map.key=p.key;map.scale=p.scale==='minor'?'minor':'major';
  const alt=produceReference(map,'inspire',seed),index={drums:0,harmony:1,bass:2,lead:3}[role],track=alt.tracks[index];
  return {...p,tracks:[...p.tracks,{...track,id:makeId('trk'),name:track.name+' · Response'}]};
}
