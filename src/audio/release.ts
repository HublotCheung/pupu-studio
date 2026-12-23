/* Hublot_Cheung */
import type {Project} from '../core/schema';
import {renderWindow} from './renderWindow';
import {renderProject} from './engine';
import {downloadBlob,encodeWav} from './wav';
import {safeFileName} from './export';
import {appUrl} from '../core/paths';
import {pictureWindow,getVisual,inPicture} from '../core/visualTrack';

/** 样本峰值和双声道 RMS；不将其标为 true peak 或 LUFS。 */
export function measure(samples:Float32Array[]){
  let peak=0,squares=0,size=0;for(const channel of samples){for(const x of channel){peak=Math.max(peak,Math.abs(x));squares+=x*x;}size+=channel.length;}
  const db=(v:number)=>v?20*Math.log10(v):-Infinity;
  return {peakDb:db(peak),rmsDb:db(Math.sqrt(squares/Math.max(1,size)))};
}
export function releaseRange(p:Project,startBar:number,endBar:number){
  const bar=p.timeSignature[0]*4/p.timeSignature[1];
  if(!Number.isInteger(startBar)||!Number.isInteger(endBar)||startBar<1||endBar<startBar||endBar>Math.ceil(p.lengthBeats/bar))throw Error('desk.badRange');
  const from=(startBar-1)*bar,to=Math.min(p.lengthBeats,endBar*bar);
  const result=renderWindow(p,from,to);return {...result,visuals:pictureWindow(p,from,to),cues:p.cues?.filter(c=>c.beat<to&&c.beat>=from).map(c=>({...c,beat:c.beat-from}))};
}
export async function releaseWav(p:Project,rate:44100|48000,bits:16|24,normalize:boolean,signal:AbortSignal){
  const audio=await renderProject(p,{sampleRate:rate});signal.throwIfAborted();
  const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
  const stats=measure(channels);if(normalize&&Number.isFinite(stats.peakDb)){
    const gain=10**((-1-stats.peakDb)/20);for(const c of channels)for(let i=0;i<c.length;i++)c[i]*=gain;
  }
  const final=normalize?measure(channels):stats;downloadBlob(encodeWav(audio,bits),safeFileName(p.name)+'_mix.wav');return final;
}
/** 音源和标题共享 AudioContext 时钟。只在用户明确点击时渲染及录制，取消会释放所有轨道。 */
export async function exportLyricVideo(p:Project,signal:AbortSignal,onProgress:(v:number)=>void){
  if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)throw Error('desk.videoUnsupported');
  const type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));if(!type)throw Error('desk.videoUnsupported');
  const context=new AudioContext();let frame=0,source:AudioBufferSourceNode|undefined,stream:MediaStream|undefined;
  const pictures=new Map<string,HTMLImageElement|HTMLVideoElement>(),urls:string[]=[];
  try{
    await context.resume();const buffer=await renderProject(p,{sampleRate:44100});signal.throwIfAborted();
    const img=new Image();img.src=appUrl('session-art/hero.webp');await img.decode();signal.throwIfAborted();
    for(const v of p.visuals??[]){if(pictures.has(v.assetId))continue;const blob=await getVisual(v.assetId);if(!blob)throw Error('desk.visualMissing');
      const u=URL.createObjectURL(blob);urls.push(u);
      if(v.kind==='image'){const i=new Image();i.src=u;await i.decode();pictures.set(v.assetId,i);}
      else{const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';await new Promise<void>((ok,no)=>{const timer=setTimeout(()=>no(Error('desk.fail')),12000);video.onloadeddata=()=>{clearTimeout(timer);ok();};video.onerror=()=>{clearTimeout(timer);no(Error('desk.fail'));};video.src=u;});pictures.set(v.assetId,video);}signal.throwIfAborted();}
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d')!;
    const dest=context.createMediaStreamDestination();source=context.createBufferSource();source.buffer=buffer;source.connect(dest);
    stream=canvas.captureStream(24);stream.addTrack(dest.stream.getAudioTracks()[0]);const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:3_000_000}),blobs:BlobPart[]=[];
    const cues=[...(p.cues??[])].sort((a,b)=>a.beat-b.beat),start=context.currentTime+.15;
    let playingVideo:HTMLVideoElement|undefined;const draw=()=>{const t=Math.max(0,context.currentTime-start),beat=t*p.bpm/60,v=inPicture(p,beat),visual=v?pictures.get(v.assetId):undefined;
      if(playingVideo&&playingVideo!==visual){playingVideo.pause();playingVideo=undefined;}
      if(v&&visual instanceof HTMLVideoElement){playingVideo=visual;const at=Math.min(visual.duration,v.offsetSec+(beat-v.startBeat)*60/p.bpm);if(Math.abs(at-visual.currentTime)>.2)visual.currentTime=at;if(visual.paused&&at<visual.duration-.03)void visual.play().catch(()=>{});}
      const source=visual??img,w=source instanceof HTMLVideoElement?source.videoWidth:source.naturalWidth,h=source instanceof HTMLVideoElement?source.videoHeight:source.naturalHeight;
      const fit=Math.min(1280/(w||1280),720/(h||720));ctx.fillStyle='#09131b';ctx.fillRect(0,0,1280,720);ctx.drawImage(source,(1280-w*fit)/2,(720-h*fit)/2,w*fit,h*fit);
      ctx.fillStyle='rgba(8,17,23,.62)';ctx.fillRect(0,440,1280,280);ctx.fillStyle='#ffe1bb';ctx.font='20px sans-serif';ctx.fillText('PUPU STUDIO  /  '+p.bpm+' BPM',48,496);
      ctx.fillStyle='white';ctx.font='bold 44px sans-serif';ctx.fillText(p.name,48,557,1184);ctx.font='29px sans-serif';
      const cue=cues.filter(c=>c.beat<=beat).at(-1);if(cue)ctx.fillText(cue.text,48,621,1184);
      ctx.fillStyle='#ea865e';ctx.fillRect(48,665,1184*Math.min(1,t/buffer.duration),5);
      onProgress(Math.min(99,Math.floor(t/buffer.duration*100)));frame=requestAnimationFrame(draw);};
    draw();
    await new Promise<void>((resolve,reject)=>{
      const abort=()=>{if(rec.state!=='inactive')rec.stop();};
      signal.addEventListener('abort',abort,{once:true});rec.ondataavailable=e=>{if(e.data.size)blobs.push(e.data);};
      rec.onerror=()=>{signal.removeEventListener('abort',abort);reject(Error('desk.fail'));};
      rec.onstop=()=>{signal.removeEventListener('abort',abort);signal.aborted?reject(new DOMException('Cancelled','AbortError')):resolve();};
      source!.onended=abort;rec.start(500);source!.start(start);if(signal.aborted)abort();
    });
    signal.throwIfAborted();downloadBlob(new Blob(blobs,{type}),safeFileName(p.name)+(type.includes('mp4')?'.mp4':'.webm'));onProgress(100);
  }finally{cancelAnimationFrame(frame);for(const el of pictures.values())if(el instanceof HTMLVideoElement){el.pause();el.removeAttribute('src');el.load();}urls.forEach(u=>URL.revokeObjectURL(u));try{source?.stop()}catch{/* 已结束 */}stream?.getTracks().forEach(t=>t.stop());await context.close();}
}
