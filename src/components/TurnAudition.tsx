/* Hublot_Cheung */
import {useEffect,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import type {AgentChatMessage} from '../store/useAgentStore';
import {useAppStore} from '../store/useAppStore';
import {auditionProject,stopCue,useCue} from '../audio/cuePlayer';
import {renderWindow} from '../audio/renderWindow';
import {putTake} from '../core/takes';
import {makeId} from '../core/id';
import {usePartLocation} from '../store/useClipScope';
import {useProjectStore} from '../store/useProjectStore';
import {stopPlayback} from '../audio/engine';
export function TurnAudition({m}:{m:AgentChatMessage}){
  const {t}=useI18n(),[saved,S]=useState(false),cue=useCue(s=>s.id),prefix='turn:'+m.id+':';
  useEffect(()=>()=>{if(useCue.getState().id.startsWith(prefix))stopCue();},[prefix]);
  if(!m.base||!m.draft)return null;const before=m.base,after=m.draft,section=after.sections.find(s=>s.id===m.focus?.sectionId);
  const at=section?.startBeat??0,bar=after.timeSignature[0]*4/after.timeSignature[1],width=Math.min(section?.lengthBeats??Infinity,bar*4);
  const play=async(b:boolean)=>{const p=b?before:after;try{const start=Math.min(at,Math.max(0,p.lengthBeats-.25));await auditionProject(prefix+(b?'A':'B'),renderWindow(p,start,Math.min(p.lengthBeats,start+width)),width);}catch{useAppStore.getState().showToast(t('desk.fail'),'error');}};
  const save=async()=>{try{await putTake(after,{text:m.content,bpm:after.bpm,bars:Math.ceil(after.lengthBeats/bar),style:'lofi'},makeId('turn'),'B',m.model??'Pupu Studio');S(true);}catch{useAppStore.getState().showToast(t('desk.fail'),'error');}};
  const locate=()=>{const state=useProjectStore.getState(),p=state.project,f=m.focus;if(!f||p.id!==f.projectId)return;
    const s=p.sections.find(s=>s.id===f.sectionId),start=s?.startBeat??0,end=s?start+s.lengthBeats:p.lengthBeats;
    const tr=p.tracks.find(t=>t.id===f.trackId),c=tr?.clips.find(c=>c.kind==='midi'&&c.startBeat<end&&c.startBeat+c.lengthBeats>start);if(!tr||!c){useAppStore.getState().showToast(t('desk.noClip'),'info');return;}
    stopCue();stopPlayback();const a=useAppStore.getState();a.setPlaying(false);a.setActiveTab('arrangement');state.selectClip(tr.id,c.id);a.setPositionBeats(Math.max(start,c.startBeat));
    usePartLocation.setState({request:{projectId:p.id,trackId:tr.id,clipId:c.id,from:Math.max(0,start-c.startBeat),to:Math.min(c.lengthBeats,end-c.startBeat),absolute:Math.max(start,c.startBeat),nonce:performance.now()}});
  };
  return <div className="turn-audition">
    {m.focus&&<small>{m.focus.trackName} · {section?t('section.'+section.name):t('music.whole')}</small>}
    <button aria-pressed={cue===prefix+'A'} onClick={()=>void play(true)}>{cue===prefix+'A'?'■':'▷'} A · {t('orbit.before')}</button>
    <button aria-pressed={cue===prefix+'B'} onClick={()=>void play(false)}>{cue===prefix+'B'?'■':'▷'} B · {t('orbit.after')}</button>
    <button disabled={saved} onClick={()=>void save()}>{saved?'✓ ':''}{t('orbit.keepTake')}</button>
    {m.focus&&<button onClick={locate}>{t('orbit.locate')} ↗</button>}
  </div>;
}
