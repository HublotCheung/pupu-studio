/* Hublot_Cheung · Validated score instructions shared by the model, offline engine and verifier. */
import {z} from 'zod';
import {makeId} from '../core/id';
import type {Project,Track,Note,Section} from '../core/schema';
import {createRng} from '../core/generators';
import {correctToScale,keyToPitchClass} from '../core/theory';
export const parts=['keys','bass','drums','lead'] as const;
export type Role=typeof parts[number];
export const sheetSchema=z.array(z.object({name:z.enum(['intro','verse','chorus','bridge','outro']),bars:z.number().int().min(1).max(64),parts:z.array(z.enum(parts)).min(1).max(4),energy:z.number().min(0).max(1).optional()})).min(1).max(24).refine(rows=>rows.reduce((s,r)=>s+r.bars,0)<=64,'Section lengths exceed 64 bars');
export type FormSheet=z.infer<typeof sheetSchema>;
export const rolePatterns:Record<Role,RegExp>={keys:/钢琴|鋼琴|电钢|電鋼|键盘|鍵盤|和弦|piano|keys|rhodes|chords/i,bass:/贝斯|貝斯|低音|bass/i,drums:/鼓|drums?|percussion/i,lead:/主旋律|主奏|旋律|lead|melody/i};
const sectionWords:Record<Section['name'],RegExp>={intro:/前奏|引子|intro/i,verse:/主歌|verse/i,chorus:/副歌|chorus|refrain/i,bridge:/桥段|橋段|间奏|間奏|bridge/i,outro:/尾奏|尾声|尾聲|outro/i};
export function sectionWord(s:string){return (Object.keys(sectionWords) as Section['name'][]).find(k=>sectionWords[k].test(s));}
export function roleOf(t:Track):Role|undefined{return t.kind==='drum'?'drums':parts.find(k=>rolePatterns[k].test(t.name));}
export function parseSheet(text:string):FormSheet|undefined{
  const digits='零一二三四五六七八九';
  text=text.replace(/[零一二两兩三四五六七八九十]+(?=\s*小[节節])/g,s=>{s=s.replace(/[两兩]/g,'二');const [a,b]=s.split('十');return String(b!==undefined?(a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0):digits.indexOf(a));});
  // Only infer a form when every named section has an explicit duration. Never invent a silent part.
  const hits=[...text.matchAll(/前奏|引子|主歌|副歌|桥段|橋段|间奏|間奏|尾奏|尾声|尾聲|\b(?:intro|verse|chorus|bridge|outro|refrain)\b/gi)];
  if(hits.length<2)return;
  const rows:FormSheet=[];let active:Role[]=[];
  for(let i=0;i<hits.length;i++){const h=hits[i],left=text.slice(0,h.index),rest=text.slice(h.index!+h[0].length,hits[i+1]?.index??text.length);
    const before=/(?:^|[,，;；:：\s])(\d+)\s*(?:小[节節]|[- ]?bars?)\s*$/i.exec(left),after=/^\s*[:：(\-]?\s*(\d+)\s*[- ]?(?:小[节節]|bars?)/i.exec(rest);
    const bars=Number(after?.[1]??before?.[1]);if(!Number.isInteger(bars)||bars<=0)return;
    const desc=rest.replace(/[,，;；。]\s*\d+\s*(?:小[节節]|[- ]?bars?)\s*$/i,'');
    const excluded=parts.filter(k=>new RegExp('(?:不要|没有|沒有|不加|无|無|without |no |exclude )(?:任何|the )?(?:'+rolePatterns[k].source+')','i').test(desc));
    const named=parts.filter(k=>rolePatterns[k].test(desc)&&!excluded.includes(k));
    if(named.length)active=/加入|加上|进入|進入|\b(?:add|enters?|joins?)\b/i.test(desc)&&active.length?[...new Set([...active,...named])]:named;
    if(/全编制|全編制|全乐队|全樂隊|全体|全部乐器|full (?:band|ensemble)/i.test(desc))active=[...parts];
    if(!active.length)active=[...parts];
    active=active.filter(k=>!excluded.includes(k));if(!active.length)return;
    rows.push({name:sectionWord(h[0])!,bars,parts:[...active]});
  }
  const r=sheetSchema.safeParse(rows);return r.success?r.data:undefined;
}
export type Focus={projectId:string;trackId:string;sectionId:string;trackName:string;sectionName:string;operation:SectionOp};
export const ops=['softer','louder','sparser','busier','lift','variation','rest'] as const;
export type SectionOp=typeof ops[number];
export function readOp(s:string):SectionOp|undefined{
  if(/轻一点|輕一點|轻些|輕些|轻一|輕一|弱一点|弱一點|压低|壓低|小一点|小一點|柔和|quiet|softer|lower|gentler/i.test(s))return 'softer';
  if(/响一点|響一點|大一点|大一點|更响|更響|更重|louder|stronger/i.test(s))return 'louder';
  if(/稀疏|稀一点|稀一點|留白|简单些|簡單些|少一些|sparser|sparse|simpler|thin out/i.test(s))return 'sparser';
  if(/密集|更密|密一点|密一點|更丰富|更豐富|busy|busier|denser|more active/i.test(s))return 'busier';
  if(/提升能量|更有层次|更有層次|抬起|更有冲击|更有衝擊|lift|more energy|bigger|build up/i.test(s))return 'lift';
  if(/静音|靜音|去掉|休止|mute|silence|drop out/i.test(s))return 'rest';
  if(/变奏|變奏|换个走向|換個走向|vary|variation|reharmon/i.test(s))return 'variation';
}
export function focusRequest(p:Project,text:string,previous?:Focus):{focus?:Focus;unresolved?:boolean}{
  if(/tempo|bpm|速度|整曲|整首|whole song|entire project/i.test(text))return {};
  if(parseSheet(text)||/^(?:写一|寫一|创作一|創作一|生成一|create (?:a|an)|compose (?:a|an))/i.test(text.trim()))return {};
  const op=readOp(text),word=sectionWord(text),pronoun=/再|刚才|剛才|上(?:一|次)|它|那里|那裡|\b(?:again|it|that|same|more|even)\b/i.test(text);if(!op||!word&&!pronoun)return {};
  if(!word&&!previous)return /^(?:再|even |again|it )/.test(text.trim().toLowerCase())?{unresolved:true}:{};
  const prev=previous?.projectId===p.id?previous:undefined;
  const matches=p.sections.filter(s=>s.name===word),index=/(?:第二|第\s*2|second|2nd)/i.test(text)?1:0;
  const section=word?matches[index]:prev?.sectionId==='@song'?{id:'@song',name:'song'}:p.sections.find(s=>s.id===prev?.sectionId);
  const role=parts.find(k=>rolePatterns[k].test(text)),explicit=p.tracks.find(t=>t.name.length>2&&text.toLowerCase().includes(t.name.toLowerCase()));
  const candidates=role?p.tracks.filter(t=>roleOf(t)===role):[];
  const track=explicit??(candidates.length===1?candidates[0]:undefined)??(!role?p.tracks.find(t=>t.id===prev?.trackId):undefined);
  if(!track||!section)return {unresolved:true};
  return {focus:{projectId:p.id,trackId:track.id,sectionId:section.id,trackName:track.name,sectionName:section.name,operation:op}};
}
export function distinctStages(s:string){
  if(/不要执行|不要執行|只(?:给|給)?建议|只討論|只讨论|do not edit|plan only|lyrics?:|歌词[:：]|歌詞[:：]/i.test(s))return [s];
  const chunks=s.split(/(?:[,，;；。]\s*)?(?:然后|然後|接着|接著|最后|最後|\band then\b|\bthen\b|\bfinally\b)\s*/i).map(x=>x.trim()).filter(Boolean);
  return chunks.length>1&&chunks.slice(1).every(c=>/^(?:再|把|将|將|写|寫|创作|創作|生成|添|加|续|續|延|混音|调整|調整|分析|复刻|復刻|make|add|set|adjust|mix|balance|extend|write|compose|create|analy[sz]e|rebuild|lower|raise|humanize)/i.test(c))?chunks:[s];
}
export function shapeSection(p:Project,trackId:string,sectionId:string,op:SectionOp,amount=.24,seed=42){
  const section=sectionId==='@song'?{startBeat:0,lengthBeats:p.lengthBeats}:p.sections.find(s=>s.id===sectionId),track=p.tracks.find(t=>t.id===trackId);
  if(!section||!track||track.kind==='audio')throw Error('orbit.targetMissing');
  const from=section.startBeat,to=from+section.lengthBeats,rng=createRng(seed);let touched=0;
  const clips=track.clips.map(c=>{if(c.kind!=='midi'||c.startBeat>=to||c.startBeat+c.lengthBeats<=from)return c;
    const a=from-c.startBeat,b=to-c.startBeat,notes:Note[]=[];
    const events=[...new Set(c.notes.filter(n=>n.startBeat<b&&n.startBeat+n.durationBeats>a).map(n=>n.startBeat))].sort((a,b)=>a-b);
    for(const n of c.notes){const first=Math.max(n.startBeat,a),last=Math.min(n.startBeat+n.durationBeats,b);if(last<=first){notes.push(n);continue;}touched++;
      if(n.startBeat<first)notes.push({...n,durationBeats:first-n.startBeat});
      const cur={...n,id:n.startBeat<first?makeId('n'):n.id,startBeat:first,durationBeats:last-first};
      const i=events.indexOf(n.startBeat);
      if(op!=='rest'&&(op!=='sparser'||i%2===0)){
        if(op==='softer'||op==='louder'||op==='lift')cur.velocity=Math.max(.01,Math.min(1,cur.velocity*(op==='softer'?1-amount:1+amount)));
        if((op==='variation'||op==='lift')&&typeof cur.pitch==='number'&&(op==='variation'||i%3===0))cur.pitch=correctToScale(Math.min(127,Math.max(0,cur.pitch+(op==='lift'?5:[-3,2,4][Math.floor(rng()*3)]))),keyToPitchClass(p.key),p.scale);
        notes.push(cur);
        if(op==='busier'||op==='lift'&&track.kind==='drum'){const next=events[i+1]??b;const at=first+Math.min(.5,(next-first)/2);if(at-first>=.1&&at<b-.06){cur.durationBeats=Math.min(cur.durationBeats,at-first);notes.push({...cur,id:makeId('n'),startBeat:at,durationBeats:Math.min(.22,b-at),velocity:cur.velocity*.74});}}
      }
      if(n.startBeat+n.durationBeats>last)notes.push({...n,id:makeId('n'),startBeat:last,durationBeats:n.startBeat+n.durationBeats-last});
    }return {...c,notes:notes.sort((a,b)=>a.startBeat-b.startBeat)};});
  if(!touched)throw Error('desk.emptyRange');
  return {...p,tracks:p.tracks.map(t=>t.id===trackId?{...t,clips}:t)};
}
export function auditSheet(p:Project,sheet:FormSheet){
  const bar=p.timeSignature[0]*4/p.timeSignature[1],issues:string[]=[];let at=0;
  sheet.forEach((row,i)=>{const end=at+row.bars*bar,s=p.sections[i];
    if(!s||s.name!==row.name||s.startBeat!==at||s.lengthBeats!==end-at)issues.push(row.name+': wrong boundary');
    const heard=new Set<Role>();for(const t of p.tracks){if(t.mute||!t.volume||p.tracks.some(v=>v.solo)&&!t.solo)continue;
      if(t.clips.some(c=>c.kind==='midi'?c.notes.some(n=>n.velocity>0&&c.startBeat+n.startBeat<end&&c.startBeat+n.startBeat+n.durationBeats>at+.00001):c.startBeat<end&&c.startBeat+c.lengthBeats>at)){
        const role=roleOf(t);if(role)heard.add(role);else issues.push(row.name+': unexpected '+t.name);
      }}
    for(const part of parts)if(heard.has(part)!==row.parts.includes(part))issues.push(row.name+': '+part+(heard.has(part)?' should rest':' missing'));
    at=end;
  });if(p.lengthBeats!==at||p.sections.length!==sheet.length)issues.push('total length/form mismatch');return issues;
}
