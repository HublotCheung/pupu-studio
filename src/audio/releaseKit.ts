/* Hublot_Cheung */
import {zipSync,strToU8} from 'fflate';
import type {Project} from '../core/schema';
import {exportMp3Blob,safeFileName} from './export';
import {downloadBlob} from './wav';
import {getVisual,inPicture} from '../core/visualTrack';
import {appUrl} from '../core/paths';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export async function releaseKit(p:Project,artist:string,signal:AbortSignal){
  const mp3=await exportMp3Blob(p);signal.throwIfAborted();const visual=inPicture(p,0);
  const source=visual?.kind==='image'?await getVisual(visual.assetId):undefined;
  const image=source??await fetch(appUrl('session-art/hero.webp'),{signal}).then(r=>{if(!r.ok)throw Error('desk.fail');return r.blob();});
  if(!image?.size)throw Error('desk.visualMissing');
  const ext=image.type.includes('png')?'png':image.type.includes('jpeg')?'jpg':'webp',name='cover.'+ext;
  const cues=[...p.cues??[]].sort((a,b)=>a.beat-b.beat),lrc=cues.map(c=>{const cs=Math.round(c.beat*6000/p.bpm);return `[${String(Math.floor(cs/6000)).padStart(2,'0')}:${String(Math.floor(cs/100)%60).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}]${c.text}`;}).join('\n');
  const title=escape(p.name),credit=escape(artist.trim()||'Pupu Studio'),meta=`${p.bpm} BPM · ${escape(p.key)} ${escape(p.scale)} · ${p.tracks.length} tracks`;
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · ${credit}</title><style>body{margin:0;background:#171b1e;color:#faf7ee;font:16px/1.5 system-ui}main{width:min(700px,92%);margin:6vh auto}img{width:100%;border-radius:18px}h1{font-size:clamp(32px,6vw,66px);margin:.4em 0 0;line-height:1.05}audio{width:100%;margin:1em 0}a{color:#ffbc92}li{opacity:.65;margin:.4em 0}li.now{opacity:1;color:#ffc6a0}</style><main><img alt="" src="${name}"><h1>${title}</h1><p>${credit} · ${meta}</p><audio controls preload="metadata" src="mix.mp3"></audio><p><a download href="mix.mp3">MP3</a> · <a download href="lyrics.lrc">LRC</a></p><ol>${cues.map(c=>`<li data-at="${c.beat*60/p.bpm}">${escape(c.text)}</li>`).join('')}</ol><footer>Pupu Studio · Hublot_Cheung</footer></main><script>const player=document.querySelector('audio'),lines=[...document.querySelectorAll('li')];player.ontimeupdate=()=>{let active;for(const l of lines)if(+l.dataset.at<=player.currentTime)active=l;lines.forEach(l=>l.classList.toggle('now',l===active))};</script></html>`;
  const manifest={title:p.name,artist,bpm:p.bpm,key:p.key,scale:p.scale,seconds:p.lengthBeats*60/p.bpm,tracks:p.tracks.map(t=>t.name),sections:p.sections.map(s=>({name:s.name,at:s.startBeat*60/p.bpm})),watermark:'Hublot_Cheung'};
  const zip=zipSync({'index.html':strToU8(html),'mix.mp3':new Uint8Array(await mp3.arrayBuffer()),[name]:new Uint8Array(await image.arrayBuffer()),'lyrics.lrc':strToU8(lrc),'release.json':strToU8(JSON.stringify(manifest,null,2))},{level:0});signal.throwIfAborted();downloadBlob(new Blob([new Uint8Array(zip).buffer],{type:'application/zip'}),safeFileName(p.name)+'_listening-page.zip');
}
