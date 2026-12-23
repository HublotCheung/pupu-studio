/* Hublot_Cheung */
import {useEffect,useState} from 'react';
import {loadAudioBuffer} from '../audio/loader';
import type {AudioClip} from '../core/schema';
import {getAssetById} from '../packs/registry';
import {usePackStore} from '../store/usePackStore';
/** 从真正的采样数据提取时间窗包络；未加载时不绘制模拟波形。 */
export function ClipWave({clip,bpm}:{clip:AudioClip;bpm:number}){
  const [peaks,P]=useState<number[]>([]),revision=usePackStore(s=>s.version);
  useEffect(()=>{let active=true;P([]);void loadAudioBuffer(clip.assetId).then(buffer=>{
    if(!active)return;const item=getAssetById(clip.assetId)?.item,rate=item?.type==='loop'&&item.bpm?item.bpm:bpm,pcm=buffer.getChannelData(0);
    const off=clip.offsetBeat*60/rate*buffer.sampleRate,len=clip.lengthBeats*60/rate*buffer.sampleRate;
    const wave=Array.from({length:72},(_,i)=>{let peak=0;for(let j=0;j<64;j++){let pos=Math.floor(off+len*(i+j/64)/72);if(clip.loop)pos%=pcm.length;if(pos<pcm.length)peak=Math.max(peak,Math.abs(pcm[pos]));}return peak;});P(wave);
  }).catch(()=>{});return()=>{active=false;};},[clip.assetId,clip.offsetBeat,clip.lengthBeats,clip.loop,bpm,revision]);
  return <div className="clip-waveform">{peaks.map((v,i)=><span key={i} style={{height:`${Math.max(1,v*100)}%`}}/>)}</div>;
}
