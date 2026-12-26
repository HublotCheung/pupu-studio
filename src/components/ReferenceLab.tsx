/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {activeReference,analyzeReference,bindReference,forgetReference,listReferences,loadReference,sourceForReference,updateReference,type ReferenceMeta} from '../audio/musicReferences';
import {chordLabel,type MusicMap} from '../audio/referenceAnalysis';
import {produceReference,reportText} from '../agent/referenceProducer';
import {putTake} from '../core/takes';
import {makeId} from '../core/id';
import {DeskIcon} from './DeskIcon';
import {NOTE_NAMES} from '../core/theory';
import {auditionProject,stopCue,useCue} from '../audio/cuePlayer';
import {downloadScoreMidi} from '../audio/referenceMidi';
import {clock} from './PlaybackSeek';
import {useAppStore} from '../store/useAppStore';
import {stopPlayback} from '../audio/engine';
import type {StyleId} from '../core/generators';
import {sessionMap} from '../agent/sessionMusician';
import {compareMusic} from '../core/musicComparison';
import {appUrl} from '../core/paths';
import {includeOriginal,stemSession} from '../audio/stemSession';
import {ReferenceReceipt} from './ReferenceReceipt';
export function ReferenceLab({goTakes,refresh}:{goTakes:()=>void;refresh:()=>Promise<void>}){
  const {t,locale}=useI18n(),p=useProjectStore(s=>s.project),d=(s:string)=>t('music.'+s),scope=p.id;
  const [map,M]=useState<MusicMap>(),[rows,L]=useState<ReferenceMeta[]>([]),[file,F]=useState<File>(),[deep,D]=useState(false),[phase,P]=useState(''),[pct,Q]=useState(0),[err,E]=useState(''),[audio,U]=useState(''),[a,A]=useState(0),[b,B]=useState(0),[start,S]=useState(0),[end,Z]=useState(''),[style,Y]=useState<StyleId>('lofi'),[copied,C]=useState(false);
  const job=useRef<AbortController|null>(null),el=useRef<HTMLAudioElement>(null),cue=useCue(s=>s.id),identity=map?.referenceId,activeId=useRef(scope);activeId.current=scope;
  const [compare,Compare]=useState<ReturnType<typeof compareMusic>>(),[chordIndex,Chord]=useState(0);
  const [guide,Guide]=useState(false),[stems,Stems]=useState<File[]>([]),[stemName,StemName]=useState(''),[melody,Melody]=useState(true);
  const choose=(r?:MusicMap)=>{M(r);A(0);B(r?.duration??0);C(false);E('');Compare(undefined);Chord(0);Guide(false);};
  useEffect(()=>{let live=true;void Promise.all([activeReference(p),listReferences()]).then(([m,l])=>{if(live){choose(m);L(l);}}).catch(()=>{if(live)E(d('failed'));});return()=>{live=false;job.current?.abort();stopCue();};},[scope]);
  useEffect(()=>{let live=true,url='';U('');if(map?.sourceId&&map.source!=='midi')void sourceForReference(map).then(blob=>{if(live){url=URL.createObjectURL(blob);U(url);}}).catch(()=>{if(live)E(t('chat.sourceMissing'));});return()=>{live=false;if(url)URL.revokeObjectURL(url);};},[identity]);
  const error=(e:unknown)=>{const k=e instanceof Error?e.message:'';E(/^(desk|music|chat)\./.test(k)?t(k):d('failed'));};
  const act=async(fn:()=>Promise<unknown>)=>{try{E('');await fn();}catch(e){error(e);}};
  const select=async(id:string)=>{stopCue();el.current?.pause();const m=id?await loadReference(id):undefined;if(activeId.current!==scope)return;await bindReference(scope,id||null);choose(m);};
  const analyze=async(demo=false)=>{if(job.current||!demo&&!file)return;const c=job.current=new AbortController();E('');P('decode');Q(0);
    try{let input=file;if(demo){const r=await fetch(appUrl('examples/reference-cadence.wav'),{signal:c.signal});if(!r.ok)throw Error('music.failed');input=new File([await r.blob()],'Pupu Cadence.wav',{type:'audio/wav'});F(input);S(0);Z('');}
      const m=await analyzeReference(input!,{deep,transcribe:melody?'melody':undefined,from:demo?0:start,to:!demo&&end?+end:undefined,signal:c.signal,progress:(ph,v)=>{P(ph);Q(Math.min(100,Math.floor(v*100)));}});
      c.signal.throwIfAborted();await bindReference(scope,m.referenceId!);choose(m);L(await listReferences());}
    catch(e){if(!c.signal.aborted)error(e);}finally{if(job.current===c){job.current=null;P('');}}};
  const valid=!!map&&a>=0&&b>a&&b<=map.duration+.00001;
  const make=async(mode:'rebuild'|'inspire',action:'save'|'listen'|'midi')=>{if(!map||!valid)return;el.current?.pause();
    let result=produceReference(map,mode,Math.floor(Math.random()*1e9),style,a,b);
    if(action==='listen'){await auditionProject('ref:'+identity,result,result.lengthBeats);return;}if(action==='midi'){downloadScoreMidi(result);return;}
    if(mode==='rebuild'&&guide&&map.source!=='midi')result=await includeOriginal(result,map,a,b);
    stopCue();await putTake(result,{text:map.name,bpm:result.bpm,bars:Math.ceil(result.lengthBeats/(map.meter[0]*4/map.meter[1])),style},makeId('study'),mode==='rebuild'?'R':'V',mode==='rebuild'?map.source:t('desk.local'));await refresh();goTakes();};
  const importStems=async()=>{if(!stems.length||job.current)return;const c=job.current=new AbortController();P('analyze');E('');try{
    const song=await stemSession(stems,{deep,signal:c.signal,progress:(ph,n)=>{P(ph);Q(Math.floor(n*100));}},(name,i)=>StemName(`${i+1}/${stems.length} · ${name}`),map);
    await putTake(song,{text:song.name,bpm:song.bpm,style,bars:Math.ceil(song.lengthBeats/4)},makeId('stems'),'S',d('stems'));await refresh();goTakes();
  }catch(e){if(!c.signal.aborted)error(e);}finally{job.current=null;P('');StemName('');}};
  const correct=async(patch:Partial<MusicMap>)=>{if(!map)return;const m={...map,...patch};await updateReference(m);M(m);};
  return <div className="reference-lab"><section className="desk-card"><div className="desk-section-head"><h2>{d('listen')}</h2><DeskIcon name="wave"/></div><p>{d('intro')}</p>
    <fieldset disabled={!!phase} className="reference-fields"><label>{d('file')}<input type="file" accept="audio/*,.aac,.flac,.m4a,.mid,.midi" onChange={e=>{F(e.target.files?.[0]);E('');}}/></label>
      <label>{d('method')}<select aria-label={d('method')} value={melody?'melody':deep?'deep':'quick'} onChange={e=>{D(e.target.value==='deep');Melody(e.target.value==='melody');}}><option value="melody">{d('pitchPrompt')}</option><option value="quick">{d('quick')}</option><option value="deep">{d('deep')}</option></select></label>
      <label>{d('start')}<input type="number" min="0" step=".1" value={start} onChange={e=>S(+e.target.value)}/></label><label>{d('end')}<input type="number" min="0" step=".1" value={end} placeholder={d('whole')} onChange={e=>Z(e.target.value)}/></label></fieldset>
    <div className="ref-actions"><button className="desk-cta" disabled={!file||!!phase} onClick={()=>void analyze()}>{d('analyze')}</button><button className="desk-btn" disabled={!!phase} onClick={()=>void act(async()=>{const m=sessionMap(p);const row={...m,referenceId:makeId('reference')};const {writeItem}=await import('../core/workspaceDb');await updateReference(row);await writeItem('score-index:'+row.referenceId,{id:row.referenceId,name:m.name,source:m.source,duration:m.duration,time:Date.now()});await bindReference(scope,row.referenceId);choose(row);L(await listReferences());})}>{d('readSession')}</button>{phase&&<><progress value={pct} max="100"/><span role="status">{d(phase)} {pct}%</span><button className="desk-btn" onClick={()=>job.current?.abort()}>{t('common.cancel')}</button></>}</div>
    <div className="ref-actions"><button className="desk-btn" disabled={!!phase} onClick={()=>void analyze(true)}>▷ {d('demo')}</button><small>{deep?d('neuralHint'):d('quickHint')}</small></div>
    {!!rows.length&&<label>{d('library')}<select aria-label={d('library')} disabled={!!phase} value={identity??''} onChange={e=>void act(()=>select(e.target.value))}><option value="">—</option>{rows.map(r=><option key={r.id} value={r.id}>{r.name} · {r.source} · {clock(r.duration)}</option>)}</select></label>}
  </section>{map&&<><section className="desk-card reference-map"><div className="desk-section-head"><h2>{map.name}</h2><code>{map.source}</code></div>
    <div className="ref-wave" aria-label={d('energy')}>{map.wave.map((v,i)=><i key={i} style={{height:Math.max(2,Math.min(100,100*v/(Math.max(...map.wave)||1)))+'%'}}/>)}</div>
    <p>{clock(map.sourceStart??0)}–{clock((map.sourceStart??0)+map.duration)} · {map.meter.join('/')} · {d('confidence')}: {d('tempo')} {Math.round(map.tempoConfidence*100)}% / {d('key')} {Math.round(map.keyConfidence*100)}%</p>
    <div className="reference-fields"><label>BPM<input key={identity+'b'+map.bpm} type="number" min="40" max="240" step=".1" defaultValue={map.bpm} onBlur={e=>{const n=+e.target.value;if(n>=40&&n<=240&&n!==map.bpm)void act(()=>correct({bpm:n}));else e.target.value=String(map.bpm);}}/></label>
    <label>{d('key')}<select value={map.key} onChange={e=>void act(()=>correct({key:e.target.value}))}>{[...new Set([...NOTE_NAMES,map.key])].map(k=><option key={k}>{k}</option>)}</select></label>
    <label>{d('mode')}<select value={map.scale} onChange={e=>void act(()=>correct({scale:e.target.value as 'major'|'minor'}))}><option>major</option><option>minor</option></select></label></div>
    <div className="music-form">{map.sections.map((r,i)=><button key={i} title={`${clock(r.at)}–${clock(r.end)}`} onClick={()=>{A(r.at);B(r.end);}} style={{flexGrow:r.end-r.at}}>{t('section.'+r.label)} <small>{clock(r.at)}</small></button>)}</div>
    <div className="chord-strip">{map.chords.map((c,i)=><button key={i} aria-pressed={chordIndex===i} title={`${clock(c.at)}–${clock(c.end)}`} onClick={()=>{Chord(i);A(c.at);B(c.end);}}>{chordLabel(c)}</button>)}</div>
    {!!map.chords.length&&<details><summary>{d('correctChord')}</summary><div className="reference-fields"><label>{d('chord')} {chordIndex+1}<select value={chordLabel(map.chords[chordIndex])} onChange={e=>{const label=e.target.value;void act(()=>correct({chords:map.chords.map((c,i)=>i===chordIndex?{...c,root:NOTE_NAMES.indexOf(label.replace(/m$/,'') as typeof NOTE_NAMES[number]),minor:label.endsWith('m')}:c)}));}}>{NOTE_NAMES.flatMap(n=>[n,n+'m']).map(n=><option key={n}>{n}</option>)}</select></label></div></details>}
    <p>{map.parts.map(part=>`${part.name} · ${part.notes.length} ${t('desk.notes')}`).join(' / ')}</p><small>{d('estimateHint')}</small>
    <div className="ref-actions"><button className="desk-btn" onClick={()=>void act(async()=>{await navigator.clipboard.writeText(reportText(map,locale));C(true);})}>{copied?'✓ ':''}{d('copy')}</button><button className="desk-btn" onClick={()=>void act(()=>select(''))}>{d('detach')}</button><button className="desk-btn" onClick={()=>{if(confirm(t('space.confirmDelete')))void act(async()=>{await forgetReference(map.referenceId!);await select('');L(await listReferences());});}}>{t('space.delete')}</button></div>
  </section><section className="desk-card"><h2>{d('compare')}</h2><p>{d('compareHint')}</p>
    <div className="reference-fields"><label>{d('start')}<input type="number" value={a} step=".1" min={0} onChange={e=>A(+e.target.value)}/></label><label>{d('end')}<input type="number" value={b} step=".1" min={0} max={map.duration} onChange={e=>B(+e.target.value)}/></label><label>{t('desk.style')}<select value={style} onChange={e=>Y(e.target.value as StyleId)}>{['lofi','house','trap','world','cinematic','synthwave'].map(s=><option key={s}>{s}</option>)}</select></label><button className="desk-btn" onClick={()=>{A(0);B(map.duration);}}>{d('whole')}</button></div>
    {audio&&<audio ref={el} src={audio} controls preload="metadata" onPlay={()=>{stopCue();if(useAppStore.getState().isPlaying){stopPlayback();useAppStore.getState().setPlaying(false);}const v=el.current!;if(v.currentTime<(map.sourceStart??0)+a||v.currentTime>=(map.sourceStart??0)+b)v.currentTime=(map.sourceStart??0)+a;}} onTimeUpdate={e=>{if(!e.currentTarget.paused&&e.currentTarget.currentTime>=(map.sourceStart??0)+b)e.currentTarget.pause();}}/>}
    <div className="ref-actions"><button className="desk-btn" disabled={!valid} onClick={()=>void act(()=>make('rebuild','listen'))}>{cue==='ref:'+identity?'■ ':'▷ '}{d('audition')}</button><button className="desk-cta" disabled={!valid} onClick={()=>void act(()=>make('rebuild','save'))}>{d('rebuild')}</button><button className="desk-btn" disabled={!valid} onClick={()=>void act(()=>make('inspire','save'))}>{d('inspire')}</button><button className="desk-btn" disabled={!valid} onClick={()=>void act(()=>make('rebuild','midi'))}>MIDI ↓</button></div>
    {map.sourceId&&map.source!=='midi'&&<label className="check-line"><input type="checkbox" checked={guide} onChange={e=>Guide(e.target.checked)}/>{d('guide')}</label>}
    {map.referenceId&&<ReferenceReceipt id={map.referenceId}/>}<small>{d('chatHint')}</small></section>
    <section className="desk-card"><h2>{d('compareSession')}</h2><p>{d('metricHint')}</p><button className="desk-btn" onClick={()=>void act(async()=>Compare(compareMusic(map,sessionMap(p))))}>{d('measure')}</button>
    {compare&&<p role="status">Δ BPM {compare.bpmDelta} · {d('key')} {compare.sameKey?'✓':'≠'} · {d('chord')} {compare.chords==null?'—':Math.round(100*compare.chords)+'%'} · {d('intervals')} {compare.leadIntervals==null?'—':Math.round(100*compare.leadIntervals)+'%'}</p>}</section></>}
    <details className="desk-card"><summary>{d('stems')}</summary><p>{d('stemHint')}</p><input aria-label={d('stems')} type="file" multiple accept="audio/*" disabled={!!phase} onChange={e=>Stems(Array.from(e.target.files??[]))}/><button className="desk-btn" disabled={!!phase||!stems.length} onClick={()=>void importStems()}>{d('stemRun')}</button>{stemName&&<span role="status">{stemName} · {pct}% <button onClick={()=>job.current?.abort()}>{t('common.cancel')}</button></span>}</details>
    {err&&<p className="desk-status" role="alert">{err}</p>}</div>;
}
