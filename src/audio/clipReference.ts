/* Hublot_Cheung · Isolate the edited source before channel strips or the master bus. */
import type {AudioClip} from '../core/schema';
import {loadAudioBuffer} from './loader';
import {getAssetById} from '../packs/registry';
import {stretchAudioBuffer} from './stretch';
import {encodeWav} from './wav';
export async function clipRecording(clip:AudioClip,bpm:number,from:number,to:number,name:string,signal:AbortSignal){
  const sec=60/bpm,duration=(to-from)*sec;
  if(from<0||to>clip.lengthBeats+.00001||!(duration>0))throw Error('desk.badRange');if(duration>120)throw Error('music.clipLimit');
  const original=await loadAudioBuffer(clip.assetId);signal.throwIfAborted();
  const item=getAssetById(clip.assetId)?.item,scale=item?.type==='loop'&&item.bpm?item.bpm/bpm:1;
  const rate=original.sampleRate,first=Math.round((clip.offsetBeat+from)*sec*rate/scale),size=Math.max(1,Math.ceil(duration*rate/scale));
  const ctx=new OfflineAudioContext(Math.min(2,original.numberOfChannels),Math.ceil(duration*32000),32000),buf=ctx.createBuffer(original.numberOfChannels,size,rate);
  for(let ch=0;ch<buf.numberOfChannels;ch++){
    const src=original.getChannelData(ch),dst=buf.getChannelData(ch);
    if(clip.loop){for(let j=0;j<size;j++)dst[j]=src[(first+j)%src.length];}
    else dst.set(src.subarray(first,first+size));
  }
  const pitch=2**(clip.pitchSemitones/12),source=ctx.createBufferSource();
  source.buffer=Math.abs(buf.duration-duration*pitch)>.002?stretchAudioBuffer(buf,duration*pitch,ctx):buf;
  source.playbackRate.value=pitch;source.connect(ctx.destination);source.start();
  const audio=await ctx.startRendering();signal.throwIfAborted();
  for(let ch=0;ch<audio.numberOfChannels;ch++){const a=audio.getChannelData(ch);for(let j=0;j<a.length;j++){const at=from+j/audio.sampleRate/sec;
    a[j]*=clip.gain*Math.min(1,clip.fadeInBeats?at/clip.fadeInBeats:1,clip.fadeOutBeats?Math.max(0,clip.lengthBeats-at)/clip.fadeOutBeats:1);}}
  return {file:new File([encodeWav(audio)],name+' · clip.wav',{type:'audio/wav'}),duration};
}
