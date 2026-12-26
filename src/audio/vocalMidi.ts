/* Hublot_Cheung · One melody track, UTF-8 lyric meta events, same origin as the WAV. */
import {writeMidi,type MidiEvent} from 'midi-file';
import type {VocalTake} from './vocalTakes';
const midiText=(s:string)=>String.fromCharCode(...new TextEncoder().encode(s));
export function vocalMidi(t:VocalTake){
  const ppq=960,events:{at:number;rank:number;event:MidiEvent}[]=[];
  const push=(at:number,rank:number,event:MidiEvent)=>events.push({at,rank,event});
  push(0,-3,{deltaTime:0,type:'trackName',text:midiText(t.lane)});
  push(0,-2,{deltaTime:0,type:'setTempo',microsecondsPerBeat:Math.round(60000000/t.bpm)});
  const [num,den]=t.meter??[4,4];if([1,2,4,8,16].includes(den))push(0,-1,{deltaTime:0,type:'timeSignature',numerator:num,denominator:den,metronome:24,thirtyseconds:8});
  for(const n of t.rows){const a=Math.max(0,Math.round((n.at-t.originBeat)*ppq)),b=Math.max(a+1,Math.round((n.at+n.len-t.originBeat)*ppq));
    push(a,1,{deltaTime:0,type:'lyrics',text:midiText(n.lyric)});push(a,2,{deltaTime:0,type:'noteOn',channel:0,noteNumber:n.pitch,velocity:Math.max(1,Math.round(n.velocity*127))});
    push(b,0,{deltaTime:0,type:'noteOff',channel:0,noteNumber:n.pitch,velocity:0});
  }
  let prev=0;const track=events.sort((a,b)=>a.at-b.at||a.rank-b.rank).map(({at,event})=>{event.deltaTime=at-prev;prev=at;return event;});track.push({type:'endOfTrack',deltaTime:0});
  return new Uint8Array(writeMidi({header:{format:0,numTracks:1,ticksPerBeat:ppq},tracks:[track]}));
}
