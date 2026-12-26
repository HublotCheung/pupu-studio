/* Hublot_Cheung */
import {useEffect,useMemo,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {usePerformance} from '../agent/performance';
import {chooseVoiceLane,cueLyrics,demoLyrics,exampleVoiceSource,planGuide,projectVoiceSource,snapshotVoiceSource,voiceLine,voices,type GuideVoice} from '../audio/vocalScore';
import {lastGuide,renderGuide,type VocalTake} from '../audio/vocalTakes';
import {noteLabel} from '../audio/pitchedLine';
import {VocalPlayer} from './VocalPlayer';
type Draft={mode:'project'|'snapshot'|'example';lane:string;start:number;lyrics:string;voice:GuideVoice;upper:boolean};
export default function SingingDesk(){
  const {t}=useI18n(),p=useProjectStore(s=>s.project),item=usePerformance(s=>s.item?.owner===p.id?s.item:undefined);
  const storage='pupu.guide.draft:'+p.id+(item?.guide?':'+item.id:'');
  const [draft,D]=useState<Draft>(()=>{const initial:Draft={mode:item?'snapshot':'project',lane:item?.guide?.lane??'',start:1,lyrics:item?.guide?.lyrics??'',upper:item?.guide?.upper??false,voice:item?.guide?.take?.voice??voices[0]};
    try{const a=JSON.parse(localStorage.getItem(storage)??'null');if(a&&typeof a.lyrics==='string'&&a.lyrics.length<=6000)return {...initial,lyrics:a.lyrics,lane:String(a.lane??''),mode:a.mode==='example'?'example':a.mode==='snapshot'&&item?'snapshot':'project',start:Math.max(1,Number(a.start)||1),voice:voices.includes(a.voice)?a.voice:voices[0],upper:a.upper===true};}catch{/* Local storage is optional. */}return initial;});
  const [take,Take]=useState<VocalTake|undefined>(item?.guide?.take),[phase,Phase]=useState(''),[failure,E]=useState('');
  const job=useRef<AbortController|null>(null),generation=useRef(0);
  useEffect(()=>{let live=true;const n=generation.current;if(!item?.guide?.take)void lastGuide(p.id).then(saved=>{if(live&&generation.current===n)Take(saved);}).catch(()=>{});
    return()=>{live=false;job.current?.abort();job.current=null;};},[p.id,item?.id]);
  const drafts=useRef<Partial<Record<Draft['mode'],Draft>>>({});
  useEffect(()=>{drafts.current[draft.mode]=draft;try{const json=JSON.stringify(draft);localStorage.setItem(storage,json);localStorage.setItem(storage+':'+draft.mode,json);}catch{/* In-memory editing still works. */}},[storage,draft]);
  const selectSource=(mode:Draft['mode'],overrides:Partial<Draft>={})=>{let saved=drafts.current[mode];
    if(!saved)try{const a=JSON.parse(localStorage.getItem(storage+':'+mode)??'null');if(a?.mode===mode&&typeof a.lyrics==='string'&&a.lyrics.length<=6000)saved=a;}catch{/* New source. */}
    D({...draft,lane:'',start:1,upper:false,lyrics:mode==='example'?demoLyrics:mode==='snapshot'?item?.guide?.lyrics??'':'',...saved,...overrides,mode});E('');};
  const source=useMemo(()=>draft.mode==='example'?exampleVoiceSource():draft.mode==='snapshot'&&item?snapshotVoiceSource(item):projectVoiceSource(p),[draft.mode,item,p]);
  const lane=source.lanes.find(l=>l.id===draft.lane)??chooseVoiceLane(source.lanes)??source.lanes[0];
  const line=useMemo(()=>lane?voiceLine(lane):undefined,[lane]);
  const parsed=useMemo(()=>{try{if(!lane||!line)throw Error('sing.noLane');return {plan:planGuide(source,lane,draft.lyrics,draft,line)};}catch(e){return {problem:e instanceof Error?e.message:'sing.failed'};}},[source,lane,draft,line]);
  const change=(v:Partial<Draft>)=>{D(s=>({...s,...v}));E('');};
  const generate=async()=>{if(!parsed.plan||job.current)return;const c=job.current=new AbortController();generation.current++;E('');Phase('sing.loading');
    try{const plan=parsed.plan,res=await renderGuide(plan,p.id,plan.lane+' · '+t('sing.guide'),draft.mode==='project'?'project':draft.mode==='snapshot'?item?.guide?.anchor??'project':'seconds',c.signal,Phase);
      if(job.current===c)Take(res);}catch(e){if(job.current===c)E(c.signal.aborted?'ai.cancelled':e instanceof Error&&e.message.startsWith('sing.')?e.message:'sing.failed');}
    finally{if(job.current===c){job.current=null;Phase('');}}};
  return <section className="desk-card singing-desk"><div className="desk-section-head"><h2>{t('sing.title')}</h2><span className="badge">{t('sing.local')}</span></div><p>{t('sing.intro')}</p>
    <fieldset disabled={!!phase}><div className="reference-fields"><label>{t('sing.source')}<select value={draft.mode} onChange={e=>selectSource(e.target.value as Draft['mode'])}>
      <option value="project">{p.name}</option>{item&&<option value="snapshot">{t('orbit.scoreReady')}</option>}<option value="example">{t('sing.example')}</option></select></label>
      <label>{t('sing.lane')}<select value={lane?.id??''} onChange={e=>change({lane:e.target.value,start:1})}>{!lane&&<option value="">—</option>}{source.lanes.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      <label>{t('sing.voice')}<select value={draft.voice} onChange={e=>change({voice:e.target.value as GuideVoice})}>{voices.map(v=><option key={v} value={v}>{t('sing.'+v)}</option>)}</select></label>
      <label>{t('sing.start')}<input type="number" min="1" max={line?.notes.length??1} value={draft.start||''} onChange={e=>change({start:+e.target.value})}/></label></div>
    <div className="ref-actions"><button className="desk-btn" onClick={()=>selectSource('example',{lane:'example:0',start:1,lyrics:demoLyrics,upper:false})}>{t('sing.tryExample')}</button>
    <button className="desk-btn" disabled={!source.cues.length} onClick={()=>change({lyrics:cueLyrics(source),start:1})}>{t('sing.useCues')}</button></div>
    {!!line?.overlaps.length&&<label className="check-line"><input type="checkbox" checked={draft.upper} onChange={e=>change({upper:e.target.checked})}/>{t('sing.upper')}</label>}
    <label className="guide-lyrics">{t('sing.lyrics')}<textarea rows={3} maxLength={6000} value={draft.lyrics} placeholder={t('sing.placeholder')} onChange={e=>change({lyrics:e.target.value})}/></label>
    <small>{t('sing.lyricHint')}</small></fieldset>
    {parsed.plan?<><div className="guide-strip" aria-label={t('sing.mapping')}>{parsed.plan.rows.slice(0,12).map(r=><span key={r.index}><small>{noteLabel(r.pitch)}</small><b>{r.lyric}</b></span>)}{parsed.plan.rows.length>12&&<span>…</span>}</div>
    <details><summary>{t('sing.mapping')} · {parsed.plan.rows.length}</summary><div className="guide-table"><table><thead><tr>{['sing.slot','sing.lyrics','sing.pitch','sing.at','sing.length'].map(k=><th key={k}>{t(k)}</th>)}</tr></thead><tbody>{parsed.plan.rows.map(r=><tr key={r.index}><td>{r.index}</td><td>{r.lyric}</td><td>{noteLabel(r.pitch)}</td><td>{(r.at*60/source.bpm).toFixed(2)}</td><td>{(r.len*60/source.bpm).toFixed(2)}</td></tr>)}</tbody></table></div></details></>:<p role="status">{t(parsed.problem??'sing.needLyrics')}</p>}
    <div className="ref-actions"><button className="desk-cta" disabled={!parsed.plan||!!phase} onClick={()=>void generate()}>{t('sing.generate')}</button>{phase&&<><span role="status">{t(phase)}</span><button className="desk-btn" onClick={()=>job.current?.abort()}>{t('common.cancel')}</button></>}</div>
    {failure&&<p role="status">{t(failure)}</p>}{take&&<div className="guide-result"><small>{t('sing.last')}</small><VocalPlayer key={take.asset} take={take}/></div>}</section>;
}
