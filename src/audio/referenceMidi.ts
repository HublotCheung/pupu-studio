/* Hublot_Cheung · Type-1 output keeps individual tracks, names, programs and General MIDI percussion. */
import {Midi} from '@tonejs/midi';
import type {Project} from '../core/schema';
import {downloadBlob} from './wav';
const pads:Record<string,number>={kick:36,snare:38,clap:39,hat:42,openhat:46,perc:45,tom:41};
export function multitrackMidi(p:Project){
  const file=new Midi();file.name=p.name;file.header.setTempo(p.bpm);file.header.timeSignatures=[{ticks:0,timeSignature:p.timeSignature}];file.header.meta=p.sections.map(s=>({ticks:Math.round(s.startBeat*file.header.ppq),type:'marker',text:s.name}));file.header.update();
  p.tracks.filter(t=>t.clips.some(c=>c.kind==='midi'&&c.notes.length)).forEach((t,i)=>{
    const dest=file.addTrack();dest.name=t.name;dest.channel=t.kind==='drum'?9:Number(t.instrument.params?.gmChannel??(i%15>=9?i%15+1:i%15));
    dest.instrument.number=Number(t.instrument.params?.gmProgram??(t.name.toLowerCase().includes('bass')?33:0));
    for(const c of t.clips)if(c.kind==='midi')for(const n of c.notes)dest.addNote({midi:typeof n.pitch==='number'?n.pitch:pads[n.pitch]??36,ticks:Math.round((c.startBeat+n.startBeat)*file.header.ppq),durationTicks:Math.max(1,Math.round(n.durationBeats*file.header.ppq)),velocity:n.velocity});
  });return file.toArray();
}
export function downloadScoreMidi(p:Project){downloadBlob(new Blob([new Uint8Array(multitrackMidi(p)).buffer],{type:'audio/midi'}),p.name.replace(/[/\\]/g,'_')+'.mid');}
