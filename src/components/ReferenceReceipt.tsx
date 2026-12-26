/* Hublot_Cheung */
import {useEffect,useMemo,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {loadReference,sourceForReference} from '../audio/musicReferences';
import type {MusicMap} from '../audio/referenceAnalysis';
import {melodyMap,noteLabel} from '../audio/pitchedLine';
import {reconstruct} from '../audio/referenceScore';
import {downloadScoreMidi} from '../audio/referenceMidi';
import {auditionProject,stopCue,useCue} from '../audio/cuePlayer';
import {stopPlayback} from '../audio/engine';
import {useAppStore} from '../store/useAppStore';
import {makePerformance,usePerformance} from '../agent/performance';
import {useProjectStore} from '../store/useProjectStore';
export function ReferenceReceipt({id,melody=false}:{id:string;melody?:boolean}){
  const {t}=useI18n(),d=(s:string)=>t('music.'+s);
  const [open,O]=useState(false),[map,M]=useState<MusicMap>(),[err,E]=useState(''),[offset,S]=useState(0),[page,P]=useState(0),[url,U]=useState('');
  const audio=useRef<HTMLAudioElement>(null),cue=useCue(s=>s.id),token='score:'+id,active=useRef(true);
  useEffect(()=>{active.current=true;return()=>{active.current=false;if(useCue.getState().id===token)stopCue();};},[token]);
  useEffect(()=>{if(!open)return;let live=true,u='';E('');
    void (async()=>{const m=await loadReference(id);if(!m)throw Error();if(!live)return;M(melody&&!m.voice?melodyMap(m):m);
      if(m.sourceId&&m.source!=='midi'){const blob=await sourceForReference(m);if(live){u=URL.createObjectURL(blob);U(u);}}})().catch(()=>{if(live)E(d('needOriginal'));});
    return()=>{live=false;if(u)URL.revokeObjectURL(u);U('');if(useCue.getState().id===token)stopCue();};},[id,open,melody]);
  const events=useMemo(()=>map?.parts.flatMap(p=>p.notes.map(n=>({...n,part:p.name}))).sort((a,b)=>a.at-b.at)??[],[map]);
  const from=offset,end=Math.min(map?.duration??0,from+20);
  const listen=async()=>{if(!map)return;audio.current?.pause();try{E('');const score=reconstruct(map,from,end);await auditionProject(token,score,score.lengthBeats);}catch{if(active.current)E(t('desk.emptyRange'));}};
  const seek=(v:number)=>{S(v);if(audio.current){audio.current.pause();audio.current.currentTime=(map?.sourceStart??0)+v;}if(cue===token)stopCue();};
  const sing=()=>{if(!map)return;try{const rebuilt=reconstruct(map.voice?map:melodyMap(map));rebuilt.id=useProjectStore.getState().project.id;
    const item=makePerformance(rebuilt,'');item.guide={lyrics:'',upper:false,anchor:'seconds'};usePerformance.setState({item});audio.current?.pause();stopCue();location.hash='sing';}catch{E(t('sing.noLane'));}};
  return <details className="reference-receipt" onToggle={e=>O(e.currentTarget.open)}><summary>{d('hearNotes')}</summary>{open&&map&&<>
    {map.origin&&<p><a href={map.origin.page??map.origin.url} target="_blank" rel="noreferrer">{d('webSource')} ↗</a> · {map.origin.credit} {map.origin.license}</p>}
    <label>{d('start')} <input type="number" min="0" max={Math.max(0,map.duration-.05)} value={from} step=".1" onChange={e=>seek(Math.max(0,Math.min(map.duration-.05,+e.target.value)))}/></label>
    {url&&<label>{d('original')}<audio controls ref={audio} src={url} preload="metadata" onPlay={e=>{stopCue();if(useAppStore.getState().isPlaying){stopPlayback();useAppStore.getState().setPlaying(false);}const a=e.currentTarget,base=map.sourceStart??0;if(a.currentTime<base+from||a.currentTime>=base+end)a.currentTime=base+from;}} onTimeUpdate={e=>{if(!e.currentTarget.paused&&e.currentTarget.currentTime>=(map.sourceStart??0)+end)e.currentTarget.pause();}}/></label>}
    <div className="ref-actions"><button className="chat-chip" aria-pressed={cue===token} onClick={()=>void listen()}>{cue===token?'■':'▷'} {d('score')} · {(end-from).toFixed(1)} s</button>
    <button className="chat-chip" onClick={()=>downloadScoreMidi(reconstruct(map))}>{d('downloadMidi')}</button>{map.source!=='spectrum'&&<button className="chat-chip" onClick={sing}>{t('sing.open')} ↗</button>}</div>
    {map.parts.length>1&&<details><summary>{d('partMidi')}</summary>{map.parts.filter(p=>p.notes.length).map((p,i)=><button key={i} className="chat-chip" onClick={()=>downloadScoreMidi(reconstruct({...map,name:p.name,parts:[p],chords:[]}))}>{p.name} · MIDI ↓</button>)}</details>}
    <table><caption>{d('eventList')} · {events.length}</caption><thead><tr><th>{t('desk.notes')}</th><th>MIDI</th><th>{d('start')}</th><th>{d('durationSec')}</th></tr></thead><tbody>
    {events.slice(page*12,page*12+12).map((n,i)=><tr key={i}><td title={n.part}><button className="chat-chip" onClick={()=>seek(n.at)}>{noteLabel(n.pitch)}</button></td><td>{n.pitch}</td><td>{n.at.toFixed(3)}</td><td>{n.len.toFixed(3)}</td></tr>)}</tbody></table>
    {events.length>12&&<div className="ref-actions"><button aria-label={d('prevNotes')} disabled={!page} onClick={()=>P(page-1)}>←</button><span>{page+1} / {Math.ceil(events.length/12)}</span><button aria-label={d('nextNotes')} disabled={(page+1)*12>=events.length} onClick={()=>P(page+1)}>→</button></div>}
  </>}{err&&<p role="alert">{err}</p>}</details>;
}
