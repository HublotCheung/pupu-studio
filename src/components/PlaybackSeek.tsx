/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {useAppStore} from '../store/useAppStore';
export function clock(seconds:number){const s=Math.max(0,Math.floor(seconds));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
export function PlaybackSeek({onSeek}:{onSeek:(beat:number)=>void}){
  const p=useProjectStore(s=>s.project),position=useAppStore(s=>s.positionBeats),{t}=useI18n();
  const [draft,D]=useState<number|null>(null),pressed=useRef(false),latest=useRef(0);
  useEffect(()=>{pressed.current=false;D(null);},[p.id]);
  const at=Math.max(0,Math.min(p.lengthBeats,draft??position)),time=clock(at*60/p.bpm),end=clock(p.lengthBeats*60/p.bpm);
  const commit=()=>{if(!pressed.current)return;pressed.current=false;D(null);onSeek(latest.current);};
  return <div className="music-seek"><time>{time}</time><input type="range" aria-label={t('music.seek')} aria-valuetext={`${time} / ${end}`} min="0" max={p.lengthBeats} step="any" value={at}
    style={{'--played':`${at/p.lengthBeats*100}%`} as React.CSSProperties}
    onPointerDown={e=>{pressed.current=true;latest.current=at;D(at);e.currentTarget.setPointerCapture(e.pointerId);}}
    onChange={e=>{const n=Number(e.currentTarget.value);latest.current=n;if(pressed.current)D(n);else onSeek(n);}}
    onPointerUp={commit} onBlur={commit} onPointerCancel={()=>{pressed.current=false;D(null);}}
    onKeyDown={e=>{const bar=p.timeSignature[0]*4/p.timeSignature[1],step=e.shiftKey?bar:.25;
      const n=({Home:0,End:p.lengthBeats,ArrowRight:at+step,ArrowLeft:at-step,ArrowUp:at+step,ArrowDown:at-step,PageUp:at+bar,PageDown:at-bar} as Record<string,number>)[e.key];
      if(n!==undefined){e.preventDefault();e.stopPropagation();onSeek(Math.min(p.lengthBeats,Math.max(0,n)));}}}
    /><time>{end}</time></div>;
}
