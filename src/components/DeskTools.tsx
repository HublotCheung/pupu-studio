/* Hublot_Cheung */
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {useAppStore} from '../store/useAppStore';
import {executeTool} from '../agent/tools';
import {extendProject} from '../core/studioEdits';
import {makeId} from '../core/id';
import {downloadBlob} from '../audio/wav';
import {safeFileName} from '../audio/export';
import {putTake} from '../core/takes';
import {DeskIcon} from './DeskIcon';
import {ReleasePanel} from './ReleasePanel';
import {PeerPanel} from './PeerPanel';
import {PictureLane} from './PictureLane';
import {PerformanceDelivery} from './PerformanceDelivery';
import {ListeningDecks} from './ListeningDecks';
import {StudioCompanion} from './StudioCompanion';
import {usePerformance} from '../agent/performance';
const SingingDesk=lazy(()=>import('./SingingDesk'));
export function DeskTools({refresh,goTakes}:{refresh:()=>Promise<void>;goTakes:()=>void}){
  const [group,Group]=useState(()=>{if(location.hash==='#sing')return 'sing';const item=usePerformance.getState().item;return item?.owner===useProjectStore.getState().project.id?item.guide?'sing':'deliver':'score';});
  useEffect(()=>{const onHash=()=>{if(location.hash==='#sing')Group('sing');};window.addEventListener('hashchange',onHash);return()=>window.removeEventListener('hashchange',onHash);},[]);
  const selectGroup=(k:string)=>{Group(k);history.replaceState(history.state,'',k==='sing'?'#sing':'#tools');};
  const {t}=useI18n(),p=useProjectStore(s=>s.project),mutate=useProjectStore(s=>s.mutate),toast=useAppStore(s=>s.showToast);
  const [at,A]=useState(1),[note,N]=useState(''),[key,K]=useState(''),[prompt,P]=useState(''),[instrumental,I]=useState(false),[seconds,S]=useState(30),[kind,T]=useState<'song'|'split'|'sfx'>('song'),[file,F]=useState<File>(),[busy,B]=useState(false),[status,M]=useState('');
  const job=useRef<AbortController|null>(null);useEffect(()=>()=>{job.current?.abort()},[]);
  const beat=p.timeSignature[0]*4/p.timeSignature[1],cues=[...(p.cues??[])].sort((a,b)=>a.beat-b.beat);
  const cloud=async()=>{if(busy||!key.trim()||(kind!=='split'?!prompt.trim():!file))return;
    B(true);M('');const c=job.current=new AbortController();
    try{const {cloudSong,separateRecording,soundEffect}=await import('../audio/cloudMusic');const result=kind==='song'?await cloudSong(key,prompt,seconds,instrumental,c.signal):kind==='sfx'?await soundEffect(key,prompt,seconds,c.signal):await separateRecording(key,file!,c.signal);
      c.signal.throwIfAborted();await putTake(result,{text:kind!=='split'?prompt:file!.name,bars:Math.ceil(result.lengthBeats/4),style:'cinematic',bpm:result.bpm},makeId('cloud'),'A','ElevenLabs');await refresh();M(t('desk.cloudResult'));goTakes();
    }catch(e){if(!c.signal.aborted)M(e instanceof Error&&e.message.startsWith('ElevenLabs')?e.message:t('desk.fail'));}finally{B(false);job.current=null;}};
  return <div className="desk-tools">
    <nav className="orbit-groups" aria-label={t('desk.tools')}>{['score','sing','listen','deliver','connect'].map(k=><button key={k} aria-pressed={k===group} onClick={()=>selectGroup(k)}>{t(k==='sing'?'sing.group':'orbit.group_'+k)}</button>)}</nav>
    {group==='sing'&&<Suspense fallback={<p role="status">{t('desk.busy')}</p>}><SingingDesk key={p.id}/></Suspense>}
    <div className="tool-group" hidden={group!=='score'}>
    <section className="desk-card"><div className="desk-section-head"><DeskIcon name="studio"/><h2>{p.name}</h2></div><div className="tool-twins">
      <div><h3>{t('desk.extend')}</h3><p>{t('desk.extendHint')}</p><button className="desk-btn" onClick={()=>{try{const next=extendProject(p,4,Date.now());mutate(()=>next);toast(t('ai.applied'),'success');}catch{toast(t('desk.emptyRange'),'error');}}}>{t('desk.extend')} ↗</button></div>
      <div><h3>{t('desk.mix')}</h3><p>{t('desk.mixHint')}</p><button className="desk-btn" onClick={()=>{const r=executeTool('suggest_mix',{apply:true},p);if(r.result.ok){mutate(()=>r.project);toast(t('ai.applied'),'success');}}}>{t('desk.mix')} ↗</button></div>
    </div></section>
    <section className="desk-card"><h2>{t('desk.cueNotes')}</h2><p>{t('desk.notesHint')}</p>
      <div className="cue-form"><label>{t('desk.bar')}<input type="number" min="1" max={Math.ceil(p.lengthBeats/beat)} value={at} onChange={e=>A(+e.target.value)}/></label><label>{t('desk.cueNotes')}<input value={note} maxLength={2000} onChange={e=>N(e.target.value)}/></label><button className="desk-btn" disabled={!note.trim()||at<1||!Number.isInteger(at)||(at-1)*beat>=p.lengthBeats} onClick={()=>{mutate(x=>({...x,cues:[...x.cues??[],{id:makeId('cue'),beat:(at-1)*beat,text:note.trim()}]}));N('');}}>{t('desk.addCue')}</button></div>
      {cues.map(c=><div key={c.id} className="cue-row"><code>{Math.floor(c.beat/beat)+1}</code><span>{c.text}</span><button aria-label={t('space.delete')} onClick={()=>mutate(x=>({...x,cues:x.cues?.filter(v=>v.id!==c.id)}))}>×</button></div>)}
      {!!cues.length&&<button className="desk-btn" onClick={()=>{const lrc=cues.map(c=>{const cs=Math.round(c.beat*6000/p.bpm);return `[${String(Math.floor(cs/6000)).padStart(2,'0')}:${String(Math.floor(cs/100)%60).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}]${c.text}`;}).join('\n');downloadBlob(new Blob([lrc],{type:'text/plain;charset=utf-8'}),safeFileName(p.name)+'.lrc');}}>{t('desk.exportLrc')}</button>}
    </section>
    </div><div className="tool-group" hidden={group!=='deliver'}><ReleasePanel key={p.id}/>
    <PerformanceDelivery key={'delivery'+p.id} onSing={()=>selectGroup('sing')}/>
    <PictureLane key={'visual'+p.id}/>
    <PeerPanel/></div><div className="tool-group" hidden={group!=='connect'}>
    <section className="desk-card cloud-card"><h2>{t('desk.cloud')}</h2><p>{t('desk.cloudHint')}</p>
      <div className="desk-inputs"><label>{t('desk.tools')}<select disabled={busy} value={kind} onChange={e=>{T(e.target.value as typeof kind);if(e.target.value==='sfx')S(5);}}>{(['song','split','sfx'] as const).map(k=><option key={k} value={k}>{t('desk.'+k)}</option>)}</select></label><label>{t('desk.cloudKey')}<input type="password" autoComplete="off" value={key} onChange={e=>K(e.target.value)}/></label></div>
      {kind!=='split'?<><label>{t(kind==='sfx'?'desk.sfx':'desk.lyrics')}<textarea placeholder={t(kind==='sfx'?'desk.sfxHint':'desk.songHint')} value={prompt} onChange={e=>P(e.target.value)}/></label><div className="desk-inputs"><label>{t('desk.length')}<input type="number" min={kind==='sfx'?1:3} max={kind==='sfx'?22:600} value={seconds} onChange={e=>S(+e.target.value)}/></label>{kind==='song'&&<label className="check-line"><input type="checkbox" checked={instrumental} onChange={e=>I(e.target.checked)}/>{t('desk.instrumental')}</label>}</div></>:<label>{t('desk.noMedia')}<input type="file" accept="audio/*" onChange={e=>F(e.target.files?.[0])}/></label>}
      {busy?<button className="desk-btn" onClick={()=>job.current?.abort()}>{t('common.cancel')}</button>:<button className="desk-cta" disabled={!key.trim()||(kind!=='split'?(!prompt.trim()||seconds<(kind==='sfx'?1:3)||seconds>(kind==='sfx'?22:600)):!file)} onClick={()=>void cloud()}>{t('desk.run')}</button>}<span role="status">{busy?t('desk.busy'):status}</span>
    </section>
    </div><div className="tool-group" hidden={group!=='listen'}>
    <ListeningDecks/>
    <StudioCompanion/></div>
  </div>;
}
