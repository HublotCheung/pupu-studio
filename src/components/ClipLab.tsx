/* Hublot_Cheung */
import {useEffect,useState} from 'react';
import {useProjectStore} from '../store/useProjectStore';
import {useAppStore} from '../store/useAppStore';
import {useI18n} from '../i18n/useI18n';
import {editRegion,regionProject,type RegionMode} from '../core/studioEdits';
import {downloadMidi,downloadWav} from '../audio/export';
import {auditionProject,stopCue,useCue} from '../audio/cuePlayer';
import {DeskIcon} from './DeskIcon';
import {useClipScope} from '../store/useClipScope';
export function ClipLab({onClose,initial}:{onClose:()=>void;initial?:{from:number;to:number}}){
  const {t}=useI18n(),p=useProjectStore(s=>s.project),tid=useProjectStore(s=>s.selectedTrackId),cid=useProjectStore(s=>s.selectedClipId),app=useProjectStore(s=>s.applyDraft);
  const tr=p.tracks.find(t=>t.id===tid),clip=tr?.clips.find(c=>c.id===cid);
  const [from,A]=useState(initial?.from??0),[to,B]=useState(initial?.to??Math.min(clip?.lengthBeats??4,4)),[working,W]=useState(false);
  useEffect(()=>{useClipScope.setState({range:clip&&tr?{projectId:p.id,trackId:tr.id,clipId:clip.id,from,to}:null});return()=>{useClipScope.setState({range:null});if(useCue.getState().id.startsWith('range:'))stopCue();};},[p.id,clip?.id,clip?.lengthBeats,tr?.id,from,to]);
  const cue=useCue(s=>s.id);if(!clip||!tr)return <div className="clip-lab">{t('desk.noClip')} <button onClick={onClose}>{t('common.close')}</button></div>;
  const r={trackId:tr.id,clipId:clip.id,from,to},id=`range:${p.id}:${clip.id}:${from}:${to}`;
  const valid=from>=0&&to-from>=.0625&&to<=clip.lengthBeats;
  const run=async(action:RegionMode|'listen'|'wav'|'midi')=>{if(action!=='listen')W(true);try{
    if(action==='listen')await auditionProject(id,regionProject(p,r),to-from);else if(action==='wav')await downloadWav(regionProject(p,r));else if(action==='midi')downloadMidi(regionProject(p,r));
    else app(editRegion(p,r,action,Math.floor(Math.random()*1e9)));
  }catch(e){useAppStore.getState().showToast(t(e instanceof Error&&e.message.startsWith('desk.')?e.message:'desk.fail'),'error');}finally{if(action!=='listen')W(false);}};
  return <div className="clip-lab" role="region" aria-label={t('desk.clipLab')}><div className="cl-heading"><strong><DeskIcon name="create"/>{t('desk.clipLab')} · {tr.name}</strong><button onClick={onClose} aria-label={t('common.close')}><DeskIcon name="close" size={14}/></button></div>
    <small>{t('desk.rangeHint')}</small><div className="cl-controls">
    <label>{t('desk.from')}<input type="number" min={0} max={clip.lengthBeats} step=".25" value={from} onChange={e=>A(Number(e.target.value))}/></label>
    <label>{t('desk.to')}<input type="number" min=".25" max={clip.lengthBeats} step=".25" value={to} onChange={e=>B(Number(e.target.value))}/></label>
    <button disabled={!valid||working} aria-pressed={cue===id} onClick={()=>void run('listen')}>{cue===id?'■':'▷'} {t('desk.listenRange')}</button>
    {clip.kind==='midi'&&(['variation','humanize','transpose'] as const).map((mode,i)=><button disabled={!valid||working} key={mode} onClick={()=>void run(mode)}>{t('desk.'+['vary','humanize','transpose'][i])}</button>)}
    <button disabled={!valid||working} onClick={()=>void run('wav')}>{t('desk.wavRange')}</button>{clip.kind==='midi'&&<button disabled={!valid||working} onClick={()=>void run('midi')}>{t('desk.midiRange')}</button>}{!valid&&<small role="alert">{t('desk.badRange')}</small>}</div></div>;
}
