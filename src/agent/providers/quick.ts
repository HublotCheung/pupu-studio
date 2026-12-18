/* Hublot_Cheung */
import {translate} from '../../i18n';
import type {ChatProvider,ChatRequest,ChatResponse,ToolCall} from '../types';
import {detectBars,detectBpm,detectStyle,finalFromToolResult} from './mock';
import {userText} from '../wire';
const styles=['lofi','house','trap','synthwave','cinematic','world'] as const;
export type Style=typeof styles[number];
export type Action='arrange'|'tempo'|'drums'|'bass'|'chords'|'melody'|'mix'|'help';
export function readContext(req:ChatRequest){
  try{const p=JSON.parse(req.system.split('\n').at(-1)!);return {bpm:Number(p.bpm)||100,bars:Math.min(64,Math.ceil(p.lengthBeats/4)),key:p.key,scale:p.scale};}
  catch{return {bpm:100,bars:8,key:'C',scale:'major'};}
}
export function brief(req:ChatRequest){
  const last=req.messages.filter(m=>m.role==='user').at(-1);const text=last?userText(last).toLowerCase():'';
  const prev=req.messages.filter(m=>m.role==='user').slice(0,-1).map(m=>m.content.toLowerCase()).reverse();
  const styleOf=(s:string):Style|undefined=>detectStyle(s)??(/海[边邊灘滩]|拉丁|热带|熱帶|beach|tropical/.test(s)?'world':
    /舞曲|跳舞|dance|浩室/.test(s)?'house':/复古|復古|霓虹|retro/.test(s)?'synthwave':/放松|放鬆|咖啡|chill|放空/.test(s)?'lofi':undefined);
  return {text,explicitStyle:styleOf(text),style:styleOf(text)??prev.map(styleOf).find(Boolean)??'lofi',bpm:detectBpm(text),bars:detectBars(text)??Number(/\b(\d{1,2})-bar\b/.exec(text)?.[1]??0)};
}
export function plan(req:ChatRequest,action:Action,style:Style,bars:number,bpm?:number):ChatResponse{
  if(action==='help')return {text:translate(req.locale,'web.help'),toolCalls:[]};
  const ctx=readContext(req);bars=Math.min(64,Math.max(1,bars||8));
  const toolCalls:ToolCall[]=[],add=(name:string,args:Record<string,unknown>)=>toolCalls.push({id:'web_'+toolCalls.length,name,arguments:args});
  const seed=Array.from(req.messages.at(-1)?.content??'').reduce((s,c)=>(Math.imul(s,31)+c.charCodeAt(0))>>>0,42)%1000000;
  if(action==='arrange')add('generate_arrangement',{style,bars,seed,useAssets:true});
  else if(action==='mix')add('suggest_mix',{apply:true});
  else if(action!=='tempo'){
    const tool={drums:'generate_drum_pattern',bass:'generate_bassline',chords:'generate_chord_progression',melody:'generate_melody'}[action];
    add(tool,{style,bars,seed,key:ctx.key,scale:ctx.scale});
  }
  if(bpm&&bpm>=40&&bpm<=240)add('update_project',{bpm:Math.round(bpm)});
  return toolCalls.length?{toolCalls}:{text:translate(req.locale,'web.help'),toolCalls:[]};
}
export class QuickComposer implements ChatProvider{
  id='quick';name='Quick composer';
  async chat(req:ChatRequest):Promise<ChatResponse>{
    if(req.messages.at(-1)?.role==='tool')return finalFromToolResult(req,req.locale)??{toolCalls:[]};
    const {text,style,bars,bpm}=brief(req),ctx=readContext(req);
    const tempoEdit=/^(?:再|只|请|請|把|将|將|set|change|adjust|make it|speed|slow|tempo|bpm|改|調|调|加快|放慢|快一点|慢一点|快一點|慢一點)/i.test(text);
    if(tempoEdit&&!/编曲|編曲|伴奏|arrangement|groove|生成|做一段/.test(text)&&(bpm||/快|慢|faster|slower|speed up|slow down/.test(text)))
      return plan(req,'tempo',style,bars,bpm??Math.max(40,Math.min(240,ctx.bpm+(/慢|slow/.test(text)?-8:8))));
    const whole=/编曲|編曲|伴奏|整首|arrang|groove|backing|整段|写首|寫首/.test(text);
    const action:Action=whole?'arrange':/混音|\bmix\b/.test(text)?'mix':/贝斯|貝斯|bass/.test(text)?'bass':
      /鼓点|鼓點|鼓组|鼓組|drum/.test(text)?'drums':/和弦|chord/.test(text)?'chords':/旋律|melody/.test(text)?'melody':
      bars||detectStyle(text)||/写|寫|做|生成|创作|創作|谱|譜|compose|make|create|beat|music|track|song/.test(text)?'arrange':bpm?'tempo':'help';
    return plan(req,action,style,bars|| (action==='arrange'?16:Math.min(16,ctx.bars)),bpm);
  }
}
