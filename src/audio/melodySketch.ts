/* Hublot_Cheung */
import {createMidiClip} from '../core/project';
import {makeId} from '../core/id';
import {pitchedLine} from './pitchedLine';

/** The Create desk promises a 30-second sketch; the Producer analyzes the selected recording. */
export function transcribeMelody(input:Float32Array,rate:number,bpm:number){
  if(rate<8000||!Number.isFinite(rate)||!Number.isFinite(bpm)||bpm<=0)throw Error('desk.emptyRange');
  const analysis=pitchedLine(input.subarray(0,Math.ceil(30*rate)),rate);
  if(!analysis.notes.length)throw Error('desk.noMelody');
  const notes=analysis.notes.map(n=>({id:makeId('n'),pitch:n.pitch,startBeat:n.at*bpm/60,durationBeats:n.len*bpm/60,velocity:n.velocity}));
  const last=notes[notes.length-1];return createMidiClip(0,Math.max(4,Math.ceil((last.startBeat+last.durationBeats)/4)*4),notes);
}
