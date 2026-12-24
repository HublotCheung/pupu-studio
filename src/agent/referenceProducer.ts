/* Hublot_Cheung */
import type {MusicMap} from '../audio/referenceAnalysis';
import {chordLabel} from '../audio/referenceAnalysis';
import {reconstruct} from '../audio/referenceScore';
import {composeScore,type ScoreChoices} from '../core/composition';
import {z} from 'zod';
import {createStyleTemplate} from '../core/templates';
import type {StyleId} from '../core/generators';
import type {Locale} from '../i18n';
import type {ToolSpec} from './types';
import {requestIntent} from './intent';
export const REF_TOOLS:ToolSpec[]=[
  {name:'inspect_music_reference',description:'Read measured rhythm, key estimates, harmony, instrumentation/roles and form of the current reference, without editing the project.',parameters:{type:'object',properties:{}}},
  {name:'produce_from_reference',description:'Rebuild the actual timed notes, or use inspire for a new hook against the measured harmony. For inspire compose motif with zero-based scale degrees.',parameters:{type:'object',properties:{mode:{type:'string',enum:['rebuild','inspire']},style:{type:'string',enum:['lofi','house','trap','cinematic','world','synthwave']},motif:{type:'array',items:{type:'integer',minimum:-7,maximum:14}},texture:{type:'string',enum:['sparse','balanced','driving']},seed:{type:'integer'},from:{type:'number',minimum:0},to:{type:'number',minimum:0}},required:['mode']}}
];
export const musicalChoices=z.object({motif:z.array(z.number().int().min(-7).max(14)).min(2).max(16).optional(),degrees:z.array(z.number().int().min(0).max(6)).min(1).max(16).optional(),texture:z.enum(['sparse','balanced','driving']).optional(),arc:z.enum(['build','waves','release']).optional()});
export function referenceIntent(s:string):'analyze'|'rebuild'|'inspire'|undefined{
  if(/(?:参考|參考|参照|參照|reference|这首|這首|这段录音|這段錄音|附件|这段音频|這段音訊|the recording|this song|this audio)/i.test(s)){
    if(requestIntent(s)==='advice')return 'analyze';
    if(/(?:只|仅|僅)(?:想|需|要)?(?:分析|识别|識別)|不要(?:改|复刻|重建)|analysis only|do not (?:edit|remake)/i.test(s))return 'analyze';
    if(/原创|原創|另写|另寫|新曲|新旋律|灵感|靈感|类似|類似|inspir|new (?:song|melody|piece)|similar|another (?:take|one)/i.test(s))return 'inspire';
    if(/复刻|復刻|还原|還原|重建|重制|重製|翻奏|转谱|轉譜|remake|rebuild|reconstruct|transcrib|recreate/i.test(s))return 'rebuild';
    if(/分析|识别|識別|曲调|曲調|调性|調性|什么调|什麼調|速度|节奏|節奏|编曲|編曲|和弦|结构|結構|听听|聽聽|analy[sz]|recogniz|listen|tempo|bpm|key|chords?|structure|arrangement/i.test(s))return 'analyze';
  }
  if(/^(?:请|請|帮我|幫我)?(?:复刻|復刻|重建)(?:它|原曲|原版|这首|這首)?[。！!\s]*$/i.test(s))return 'rebuild';
}
export function referenceTurn(text:string,attached:boolean,previous?:string){
  return referenceIntent(text)??(attached?referenceIntent(`参考曲 ${text}`):undefined)??(previous&&referenceIntent(previous)&&/^(?:再来一版|再來一版|再写一版|another take|one more variation)[。！!.\s]*$/i.test(text)?'inspire':undefined);
}
export function reportText(m:MusicMap,l:Locale){
  const zh=l!=='en',tw=l==='zh-TW',time=(x:number)=>Math.round(x*10)/10;
  return [`${m.name} · ${m.source} · ${time(m.duration)} s`,`${m.bpm} BPM · ${m.key} ${m.scale} · ${m.meter.join('/')} ${m.source==='midi'?'':zh?'(估计)':'(estimated)'}`,
    `${zh?'和弦':'Harmony'}: ${m.chords.slice(0,12).map(c=>chordLabel(c)).join(' → ')||'—'}`,
    `${zh?'段落':'Form'}: ${m.sections.slice(0,12).map(s=>`${time(s.at)}s ${s.label}`).join(' · ')}`,
    `${zh?tw?'聲部':'声部':'Parts'}: ${m.parts.map(p=>`${p.name} (${p.notes.length})`).join(' · ')}`,
    m.source==='midi'?(zh?'音符来自 MIDI 事件；合成音色与原乐器可能不同。':'Notes come from MIDI events; playback patches may differ.'):(zh?'音高、声部与段落是估计。音区分组不等于分离原始录音。':'Pitches, roles and sections are estimates. Register grouping is not stem separation.')].join('\n');
}
export function produceReference(m:MusicMap,mode:'rebuild'|'inspire',seed:number,style:StyleId='lofi',from=0,to=m.duration,choices:ScoreChoices={}){
  const score=reconstruct(m,from,to);score.referenceLink=m.referenceId;if(mode==='rebuild')return score;
  const clipped:MusicMap={...m,duration:to-from,chords:m.chords.filter(c=>c.end>from&&c.at<to).map(c=>({...c,at:Math.max(0,c.at-from),end:Math.min(to,c.end)-from})),sections:m.sections.filter(s=>s.end>from&&s.at<to).map(s=>({...s,at:Math.max(0,s.at-from),end:Math.min(to,s.end)-from}))};
  const back=createStyleTemplate(style,4);back.name=m.name.replace(/\.[^.]+$/,'')+' · Variation';back.referenceLink=m.referenceId;
  return composeScore(back,style,Math.ceil(score.lengthBeats/4),seed,'',choices,clipped);
}
