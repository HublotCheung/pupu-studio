/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {useAppStore} from '../store/useAppStore';
import {getVisual,inPicture,makeVisual} from '../core/visualTrack';
export function PictureLane(){
  const {t}=useI18n(),p=useProjectStore(s=>s.project),mutate=useProjectStore(s=>s.mutate),beat=useAppStore(s=>s.positionBeats),playing=useAppStore(s=>s.isPlaying);
  const [preview,seek]=useState<number|null>(null),[src,S]=useState(''),[busy,B]=useState(false),[error,E]=useState('');const player=useRef<HTMLVideoElement>(null);
  const pos=playing?beat:preview??0,v=inPicture(p,pos),bar=p.timeSignature[0]*4/p.timeSignature[1],cue=[...(p.cues??[])].filter(c=>c.beat<=pos).sort((a,b)=>b.beat-a.beat)[0];
  useEffect(()=>{let ignore=false,u='';S('');if(v)void getVisual(v.assetId).then(f=>{if(!ignore&&f){u=URL.createObjectURL(f);S(u);}else if(!ignore)E(t('desk.visualMissing'));}).catch(()=>E(t('desk.fail')));return()=>{ignore=true;if(u)URL.revokeObjectURL(u);};},[v?.assetId,t]);
  const sync=()=>{const el=player.current;if(!el||!v||!Number.isFinite(el.duration))return;const time=Math.max(0,Math.min(el.duration,v.offsetSec+(pos-v.startBeat)*60/p.bpm));
    if(Math.abs(el.currentTime-time)>.18||!playing)el.currentTime=time;if(playing&&el.paused&&time<el.duration-.02)void el.play().catch(()=>{});else if(!playing&&!el.paused)el.pause();};
  useEffect(sync,[pos,src,playing]);
  const patch=(id:string,k:'lengthBeats'|'startBeat'|'offsetSec',value:number)=>{if(!Number.isFinite(value)||value<0||k==='lengthBeats'&&value<.25)return;mutate(x=>({...x,visuals:x.visuals?.map(v=>v.id===id?{...v,[k]:value}:v)}));};
  return <section className="desk-card"><h2>{t('desk.picture')}</h2><p>{t('desk.pictureHint')}</p>
    <input type="file" aria-label={t('desk.addPicture')} accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;B(true);E('');void makeVisual(f,p).then(v=>{if(useProjectStore.getState().project.id===p.id)mutate(x=>({...x,visuals:[...x.visuals??[],v]}));}).catch(()=>E(t('desk.fail'))).finally(()=>B(false));}}/>
    {!!p.visuals?.length&&<><div className="picture-monitor">{src&&v?.kind==='image'?<img src={src} alt={v.name}/>:src&&v?.kind==='video'?<video src={src} ref={player} muted playsInline onLoadedMetadata={sync}/>:null}{cue&&<span>{cue.text}</span>}</div>
      <label>{t('desk.pictureSeek')} · {Math.floor(pos/bar)+1}<input type="range" min={0} max={p.lengthBeats} step=".25" value={pos} disabled={playing} onChange={e=>seek(+e.target.value)}/></label>
      {p.visuals.map(v=><div className="picture-edit" key={v.id}><strong>{v.name}</strong><label>{t('desk.from')}<input type="number" min="0" step=".25" value={v.startBeat} onChange={e=>patch(v.id,'startBeat',+e.target.value)}/></label><label>{t('desk.span')}<input type="number" min=".25" step=".25" value={v.lengthBeats} onChange={e=>patch(v.id,'lengthBeats',+e.target.value)}/></label>
      {v.kind==='video'&&<label>{t('desk.offset')}<input type="number" min="0" step=".1" value={v.offsetSec} onChange={e=>patch(v.id,'offsetSec',+e.target.value)}/></label>}
      <button className="desk-btn" onClick={()=>mutate(x=>({...x,visuals:x.visuals?.filter(o=>o.id!==v.id)}))}>{t('space.delete')}</button></div>)}</>}
    {error&&<p role="alert">{error}</p>}</section>;
}
