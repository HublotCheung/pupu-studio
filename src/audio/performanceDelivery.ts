/* Hublot_Cheung */
import {strToU8,zipSync} from 'fflate';
import type {Performance} from '../agent/performance';
import {Midi} from '@tonejs/midi';

/** Export a portable score, independent of account, provider, or original recording. */
export function performanceBundle(item:Performance){
  const bytes=new Uint8Array(item.midi),midi=new Midi(bytes);
  if(!midi.tracks.some(t=>t.notes.length))throw Error('music.noSessionNotes');
  const cues=item.score?.cues??[];
  const brief={format:'pupu-performance/1',title:item.name,direction:item.style,
    tempoBpm:item.score?.bpm??midi.header.tempos[0]?.bpm,meter:item.score?.meter??midi.header.timeSignatures[0]?.timeSignature,
    key:item.score?.key,alignment:'Start the returned recording at project time 0; include any leading silence.',
    tracks:midi.tracks.map(t=>({name:t.name,channel:t.channel+1,notes:t.notes.length})),cues};
  return zipSync({'score.mid':bytes,'lyrics.txt':strToU8(item.lyrics),'brief.json':strToU8(JSON.stringify(brief,null,2))});
}
