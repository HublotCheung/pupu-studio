/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
type Dictation={lang:string;interimResults:boolean;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onend:(()=>void)|null;onerror:(()=>void)|null;start():void;stop():void;abort():void};
export function VoiceInput({onText,onFile,onError,canAudio,disabled}:{onText:(text:string)=>void;onFile:(file:File)=>void;onError:()=>void;canAudio:boolean;disabled:boolean}){
  const {locale,t}=useI18n();const [active,setActive]=useState(false);
  const stop=useRef<(()=>void)|null>(null),dispose=useRef<(()=>void)|null>(null),mounted=useRef(true),pending=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;dispose.current?.();};},[]);
  const SR=(window as unknown as {SpeechRecognition?:new()=>Dictation;webkitSpeechRecognition?:new()=>Dictation});
  const Rec=SR.SpeechRecognition??SR.webkitSpeechRecognition;
  const finish=()=>{pending.current=false;stop.current=null;dispose.current=null;if(mounted.current)setActive(false);};
  async function start(){
    if(stop.current){stop.current();return;}if(pending.current)return;pending.current=true;
    try{
      if(!canAudio){
        if(!Rec)throw Error();const rec=new Rec();rec.lang=locale==='en'?'en-US':locale;rec.interimResults=false;
        rec.onresult=e=>{if(mounted.current)onText(Array.from(e.results).map(r=>r[0]?.transcript??'').join(' '));};
        rec.onerror=()=>{if(mounted.current)onError();};rec.onend=finish;stop.current=()=>rec.stop();dispose.current=()=>rec.abort();rec.start();
      }else{
        let expired=false;let deadline:ReturnType<typeof setTimeout>|undefined;
        const access=navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
          if(expired||!mounted.current){stream.getTracks().forEach(s=>s.stop());throw Error();}
          return stream;
        });
        const stream=await Promise.race([access,new Promise<never>((_,reject)=>{deadline=setTimeout(()=>{expired=true;reject(Error());},15000);})]).finally(()=>clearTimeout(deadline));
        const release=()=>stream.getTracks().forEach(s=>s.stop());
        if(!mounted.current){release();return;}
        dispose.current=release;
        const recorder=new MediaRecorder(stream),parts:BlobPart[]=[];let timer:ReturnType<typeof setTimeout>;
        const end=()=>{clearTimeout(timer);if(recorder.state!=='inactive')recorder.stop();release();};
        recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
        recorder.onstop=()=>{clearTimeout(timer);release();if(mounted.current&&parts.length)onFile(new File(parts,`voice-${Date.now()}.${recorder.mimeType.includes('mp4')?'m4a':recorder.mimeType.includes('ogg')?'ogg':'webm'}`,{type:recorder.mimeType}));finish();};
        recorder.onerror=()=>{end();if(mounted.current)onError();};recorder.start();timer=setTimeout(end,25000);stop.current=end;dispose.current=end;
      }setActive(true);
    }catch{dispose.current?.();finish();onError();}
  }
  return <button className="chat-chip" type="button" disabled={disabled||(!canAudio&&!Rec)} aria-pressed={active} aria-label={t(active?'chat.stop':canAudio?'chat.record':'chat.dictate')} title={t(canAudio?'chat.record':'chat.dictate')} onClick={()=>void start()}><span aria-hidden="true">{active?'■':'●'}</span> {t(active?'chat.stop':canAudio?'chat.record':'chat.dictate')}</button>;
}
