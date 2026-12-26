/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {makePerformance,usePerformance} from '../agent/performance';
import {useProjectStore} from '../store/useProjectStore';
import {useI18n} from '../i18n/useI18n';
import {downloadBlob} from '../audio/wav';
import {safeFileName} from '../audio/export';

export function PerformanceDelivery({onSing}:{onSing:()=>void}){
  const {t}=useI18n(),d=(s:string)=>t('orbit.'+s),p=useProjectStore(s=>s.project);
  const item=usePerformance(s=>s.item?.owner===p.id?s.item:undefined);
  const [status,S]=useState(''),[busy,B]=useState(false),input=useRef<HTMLInputElement>(null),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const pack=async()=>{try{
    const snapshot=item??makePerformance(p,'');
    const {performanceBundle}=await import('../audio/performanceDelivery');
    const bytes=performanceBundle(snapshot);downloadBlob(new Blob([new Uint8Array(bytes).buffer],{type:'application/zip'}),safeFileName(snapshot.name)+'-score.zip');S(d('bundleReady'));
  }catch(e){S(t(e instanceof Error&&e.message==='music.noSessionNotes'?e.message:'desk.fail'));}};
  const receive=async(file:File)=>{if(busy)return;B(true);S('');try{
    if(!file.size||file.size>96*1024**2)throw Error('orbit.returnSize');
    const {addAudioBufferToProject}=await import('../audio/audioImport');
    const result=await addAudioBufferToProject(p,await file.arrayBuffer(),file.name.replace(/\.[^.]+$/,''));
    if(!alive.current)return;const store=useProjectStore.getState();
    if(store.project!==p)throw Error('orbit.returnChanged');
    const added=result.project.tracks.find(t=>t.id===result.trackId)!;
    const length=Math.max(p.lengthBeats,...added.clips.map(c=>c.startBeat+c.lengthBeats));
    store.applyDraft({...result.project,lengthBeats:length});store.selectClip(result.trackId,result.clipId);S(d('returnDone')+' · '+added.name);
  }catch(e){if(alive.current)S(t(e instanceof Error&&e.message.startsWith('orbit.')?e.message:'desk.fail'));}finally{if(alive.current)B(false);}};
  return <section className="desk-card performance-delivery"><h2>{d('delivery')}</h2><p>{d('deliveryHint')}</p>
    <p><strong>{item?.name??p.name}</strong>{item&&<> · {d('scoreReady')} · {item.notes} MIDI</>}</p>
    <div className="ref-actions"><button className="desk-btn" disabled={busy} onClick={()=>void pack()}>{d('downloadScoreKit')}</button><button className="desk-btn" disabled={busy} onClick={onSing}>{t('sing.open')}</button>
    {item&&<button className="desk-btn" disabled={busy} onClick={()=>{usePerformance.setState({item:undefined});S('');}}>{d('useCurrent')}</button>}
    <input type="file" ref={input} hidden accept="audio/*,.flac,.m4a,.wav" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void receive(file);}}/>
    <button className="desk-btn" disabled={busy} onClick={()=>input.current?.click()}>{d('importReturn')}</button></div><small>{d('returnHint')}</small><p role="status">{busy?t('desk.busy'):status}</p></section>;
}
