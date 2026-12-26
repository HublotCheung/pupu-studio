/* Hublot_Cheung */
import {z} from 'zod';
import type {MusicMap} from './referenceAnalysis';
import {makeId} from '../core/id';
import {writeItem} from '../core/workspaceDb';
const n=z.number().finite(),unit=n.min(0).max(1),seconds=n.nonnegative();
const part=z.object({name:z.string().max(500),role:z.enum(['lead','bass','harmony','drums']),program:n.int().min(0).max(127).optional(),channel:n.int().min(0).max(15).optional(),notes:z.array(z.object({pitch:n.int().min(0).max(127),at:seconds,len:n.positive(),velocity:unit})).max(500000)});
const https=z.string().max(4096).regex(/^https:\/\//i);
const schema=z.object({source:z.enum(['midi','spectrum','basic-pitch','periodicity']),voice:z.literal('melody').optional(),origin:z.object({url:https,page:https.optional(),credit:z.string().max(500).optional(),license:z.string().max(500).optional()}).optional(),name:z.string().max(2000),duration:n.positive(),bpm:n.min(40).max(240),tempoConfidence:unit,beatOffset:seconds,meter:z.tuple([n.int().min(1).max(16),n.int().min(1).max(16)]),key:z.string().regex(/^[A-G][b#]?$/),scale:z.enum(['major','minor']),keyCandidates:z.array(z.string()).max(32),keyConfidence:unit,parts:z.array(part).max(256),
  wave:z.array(n.nonnegative()).max(4096),chords:z.array(z.object({at:seconds,end:seconds,root:n.int().min(0).max(11),minor:z.boolean(),confidence:unit})).max(100000),sections:z.array(z.object({at:seconds,end:seconds,label:z.enum(['intro','verse','chorus','bridge','outro']),energy:n.nonnegative()})).max(20000),tempoEvents:n.int().optional(),originalDuration:n.positive().optional(),sourceStart:seconds.optional()});
// Strip local file capabilities. A bundle transports the measured score, not an undisclosed raw recording.
export const portableScore=(input:unknown):MusicMap=>schema.parse(input);
export async function restoreScore(input:unknown){
  const m=portableScore(input),id=makeId('reference');await writeItem('score-data:'+id,{...m,referenceId:id});await writeItem('score-index:'+id,{id,name:m.name,source:m.source,duration:m.duration,time:Date.now()});return id;
}
