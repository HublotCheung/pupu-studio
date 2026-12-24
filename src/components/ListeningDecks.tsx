/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {getTake,takeList,type TakeInfo} from '../core/takes';
import {exportWavBlob} from '../audio/export';
import {stopPlayback} from '../audio/engine';
import {stopCue} from '../audio/cuePlayer';
import {useAppStore} from '../store/useAppStore';
import {downloadBlob} from '../audio/wav';
import {clock} from './PlaybackSeek';
type Deck={title:string;bpm:number;rate:number;at:number;end:number;cue:number;loop:boolean;playing:boolean};
const blank=():Deck=>({title:'',bpm:120,rate:1,at:0,end:0,cue:0,loop:false,playing:false});
export function ListeningDecks(){
  const {t}=useI18n(),d=(k:string)=>t('music.'+k),[decks,D]=useState([blank(),blank()]),[mix,X]=useState(.5),[library,L]=useState<TakeInfo[]>([]),[rec,R]=useState(false),[err,E]=useState(''),[loading,G]=useState('');
  const audio=useRef<(HTMLAudioElement|null)[]>([null,null]),ctx=useRef<AudioContext>(),gains=useRef<GainNode[]>([]),dest=useRef<MediaStreamAudioDestinationNode>(),recorder=useRef<MediaRecorder>(),urls=useRef(['','']),version=useRef([0,0]),mounted=useRef(true),fader=useRef(.5);
  useEffect(()=>{mounted.current=true;void takeList().then(L).catch(()=>{});return()=>{mounted.current=false;version.current=version.current.map(x=>x+1);if(recorder.current?.state==='recording'){recorder.current.onstop=null;recorder.current.stop();}for(const u of urls.current)if(u)URL.revokeObjectURL(u);void ctx.current?.close();ctx.current=undefined;};},[]);
  const patch=(i:number,v:Partial<Deck>)=>D(prev=>prev.map((x,n)=>n===i?{...x,...v}:x));
  const cross=(x:number)=>{fader.current=x;X(x);gains.current.forEach((g,i)=>{g.gain.value=i?Math.sin(x*Math.PI/2):Math.cos(x*Math.PI/2);});};
  const arm=async()=>{stopCue();if(useAppStore.getState().isPlaying){stopPlayback();useAppStore.getState().setPlaying(false);}
    if(!ctx.current){const c=ctx.current=new AudioContext();dest.current=c.createMediaStreamDestination();gains.current=audio.current.map(el=>{const gain=c.createGain();c.createMediaElementSource(el!).connect(gain);gain.connect(c.destination);gain.connect(dest.current!);return gain;});cross(fader.current);}
    await ctx.current.resume();};
  const load=(i:number,file:Blob,title:string,bpm:number)=>{const el=audio.current[i]!;el.pause();if(urls.current[i])URL.revokeObjectURL(urls.current[i]);el.src=urls.current[i]=URL.createObjectURL(file);el.playbackRate=1;el.load();patch(i,{...blank(),title,bpm});};
  const take=async(i:number,id:string)=>{if(!id)return;const v=++version.current[i];G(id);try{const p=await getTake(id),blob=await exportWavBlob(p);if(mounted.current&&version.current[i]===v)load(i,blob,p.name,p.bpm);}catch{E(d('failed'));}finally{if(mounted.current)G('');}};
  const record=async()=>{if(recorder.current?.state==='recording'){recorder.current.stop();return;}try{await arm();const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(x=>typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported(x));if(!type)throw Error();const r=recorder.current=new MediaRecorder(dest.current!.stream,{mimeType:type}),parts:BlobPart[]=[];r.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};r.onstop=()=>{R(false);if(parts.length)downloadBlob(new Blob(parts,{type}),'pupu-deck-mix.'+(type.includes('mp4')?'m4a':'webm'));};r.start(500);R(true);}catch{E(d('failed'));}};
  return <section className="desk-card deck-room"><h2>{d('decks')}</h2><p>{d('decksHint')}</p><div className="dual-decks">{decks.map((v,i)=><div className="deck-unit" key={i}><h3>{i?'B':'A'} · {v.title||d('emptyDeck')}</h3>
    <audio ref={el=>{audio.current[i]=el;}} preload="metadata" onLoadedMetadata={e=>patch(i,{end:Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0})} onTimeUpdate={e=>{const el=e.currentTarget,end=v.cue+240/(v.bpm||120);if(v.loop&&!el.paused&&el.currentTime>=Math.min(el.duration,end)-.03)el.currentTime=v.cue;patch(i,{at:el.currentTime});}} onPlay={()=>patch(i,{playing:true})} onPause={()=>patch(i,{playing:false})} onEnded={e=>{if(v.loop&&v.cue<v.end){e.currentTarget.currentTime=v.cue;void e.currentTarget.play().catch(()=>E(d('failed')));}}}/>
    <input type="file" aria-label={'Deck '+(i?'B':'A')} accept="audio/*" onChange={e=>{const f=e.target.files?.[0];if(f){version.current[i]++;load(i,f,f.name,120);}}}/>
    <select aria-label={d('deckTake')+' '+(i?'B':'A')} value="" disabled={!!loading} onChange={e=>void take(i,e.target.value)}><option value="">{d('deckTake')}</option>{library.map(r=><option value={r.id} key={r.id}>{r.title} · {r.letter}</option>)}</select>
    <input type="range" aria-label={d('seek')+' '+(i?'B':'A')} min={0} max={v.end||1} step=".01" disabled={!v.end} value={v.at} onChange={e=>{audio.current[i]!.currentTime=+e.target.value;patch(i,{at:+e.target.value});}}/>
    <div className="reference-fields"><code>{clock(v.at)} / {clock(v.end)}</code><label>BPM<input type="number" min="40" max="240" value={v.bpm} onChange={e=>patch(i,{bpm:Math.min(240,Math.max(40,+e.target.value))})}/></label></div>
    <div className="ref-actions"><button className="desk-btn" disabled={!v.title} onClick={()=>void arm().then(()=>v.playing?audio.current[i]!.pause():audio.current[i]!.play()).catch(()=>E(d('failed')))}>{v.playing?'■':'▷'}</button>
    <button className="desk-btn" disabled={!v.end} onClick={()=>patch(i,{cue:audio.current[i]!.currentTime})}>{d('setCue')}</button><button className="desk-btn" disabled={!v.end} onClick={()=>{audio.current[i]!.currentTime=v.cue;}}>↶ {clock(v.cue)}</button><button className="desk-btn" aria-pressed={v.loop} onClick={()=>patch(i,{loop:!v.loop})}>{d('loopBar')}</button></div></div>)}</div>
    <div className="ref-actions"><label>{d('crossfade')}<input type="range" min={0} max={1} step=".01" value={mix} onChange={e=>cross(+e.target.value)}/></label><button className="desk-btn" disabled={decks.some(x=>!x.end)} onClick={()=>{const [a,b]=decks,rate=Math.max(.5,Math.min(2,a.bpm/b.bpm));audio.current[1]!.playbackRate=rate;const phase=Math.max(0,audio.current[0]!.currentTime-a.cue)*a.bpm/60%4;audio.current[1]!.currentTime=Math.min(b.end,b.cue+phase*60/b.bpm);patch(1,{rate});}}>B → A · Sync {decks[1].rate.toFixed(2)}×</button>
    <button className="desk-btn" disabled={!rec&&!decks.some(x=>x.playing)} onClick={()=>void record()}>{rec?'■':'●'} {d('recordMix')}</button></div>{err&&<p role="alert">{err}</p>}</section>;
}
