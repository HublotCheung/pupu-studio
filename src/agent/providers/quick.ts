/* Hublot_Cheung */
import {translate} from '../../i18n';
import type {ChatProvider,ChatRequest,ChatResponse,ToolCall} from '../types';
import {detectBars,detectBpm,detectStyle,finalFromToolResult} from './mock';
import {userText} from '../wire';
import {requestIntent} from '../intent';
import {noteNameToMidi} from '../../core/theory';
import {clipTarget} from '../clipTarget';
const styles=['lofi','house','trap','synthwave','cinematic','world'] as const;
export type Style=typeof styles[number];
export type Action='arrange'|'tempo'|'drums'|'bass'|'chords'|'melody'|'mix'|'help';
export function readContext(req:ChatRequest){
  try{const p=JSON.parse(req.system.split('\n').at(-1)!);const bar=p.beatsPerBar||4;return {bpm:Number(p.bpm)||100,bars:Math.min(64,Math.ceil(p.lengthBeats/bar)),bar,key:p.key,scale:p.scale};}
  catch{return {bpm:100,bars:8,bar:4,key:'C',scale:'major'};}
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
  const s=brief(req).text;
  const tonal=/(?:^|[^a-z])([a-g])([#b]?)\s*(major|minor|dorian|pentatonic|大调|大調|小调|小調|五声|五聲)/i.exec(s);
  const key=tonal?tonal[1].toUpperCase()+tonal[2]:undefined;
  const scale=tonal?({大调:'major',大調:'major',小调:'minor',小調:'minor',五声:'pentatonic',五聲:'pentatonic'} as Record<string,string>)[tonal[3]]??tonal[3]:undefined;
  if(action==='arrange')add('generate_arrangement',{style,bars,seed,useAssets:true,mood:s,...(key?{key,scale}:{})});
  else if(action==='mix')add('suggest_mix',{apply:true});
  else if(action!=='tempo'){
    const tool={drums:'generate_drum_pattern',bass:'generate_bassline',chords:'generate_chord_progression',melody:'generate_melody'}[action];
    add(tool,{style,bars,seed,key:key??ctx.key,scale:scale??ctx.scale});
  }
  if(bpm&&bpm>=40&&bpm<=240)add('update_project',{bpm:Math.round(bpm)});
  return toolCalls.length?{toolCalls}:{text:translate(req.locale,'web.help'),toolCalls:[]};
}
export class QuickComposer implements ChatProvider{
  id='quick';name='Quick composer';
  async chat(req:ChatRequest):Promise<ChatResponse>{
    if(req.messages.at(-1)?.role==='tool')return finalFromToolResult(req,req.locale)??{toolCalls:[]};
    const scope=req.production?.focus;if(scope)return {toolCalls:[{id:'shape',name:'shape_section_part',arguments:{trackId:scope.trackId,sectionId:scope.sectionId,operation:scope.operation}}]};
    const sheet=req.production?.form;if(sheet){const b=brief(req);return plan(req,'arrange',b.style,sheet.reduce((s,r)=>s+r.bars,0),b.bpm);}
    if(req.musicAction)return req.musicAction==='analyze'?{toolCalls:[{name:'inspect_music_reference',arguments:{},id:'map'}]}:{toolCalls:[{name:'produce_from_reference',arguments:{mode:req.musicAction,style:brief(req).style},id:'score'}]};
    const {text,style,bars,bpm}=brief(req),ctx=readContext(req);
    if(/分析|识别|識別|analy[sz]e|what.*(?:key|chord)|find.*(?:tempo|key)/i.test(text)&&/当前|目前|工程|曲目|project|session|current arrangement/i.test(text))return {toolCalls:[{id:'listen',name:'analyze_session_score',arguments:{locale:req.locale}}]};
    if(/(?:跟随|跟隨|配合|匹配|依照|沿用|follow|match|fit).{0,30}(?:和声|和聲|和弦|工程|现在|現在|chord|harmony|session|project)|(?:和声|和聲|和弦|chords?).{0,24}(?:写|寫|配|add|write)/i.test(text))return {toolCalls:[{id:'accompany',name:'add_matching_part',arguments:{role:/bass|贝斯|貝斯/.test(text)?'bass':/drum|鼓/.test(text)?'drums':/旋律|lead|melody/.test(text)?'lead':'harmony',seed:Date.now()>>>0}}]};
    const intent=requestIntent(req.messages.filter(m=>m.role==='user').at(-1)?.content??'');
    if(intent==='advice')return /mix|混音/.test(text)?{toolCalls:[{id:'mix_review',name:'suggest_mix',arguments:{apply:false}}]}:{toolCalls:[],text:translate(req.locale,/曲|鼓|琴|乐|樂|律|音|music|chord|tempo|song|beat|bass|drums?/.test(text)?'chat.adviceOnly':'web.help')};
    if(/续写|續寫|延长(?:整曲|歌曲)|延長(?:整曲|歌曲)|\bextend\b/.test(text))return {toolCalls:[{id:'extend',name:'extend_song',arguments:{bars:bars||4,seed:Date.now()%100000}}]};
    const selection=req.selection;
    if(/歌词|歌詞|\blyrics?\b|\bcue\b/.test(text)&&!/(?:arrangement|backing|伴奏)/.test(text)){
      const original=req.messages.filter(m=>m.role==='user').at(-1)?.content??'';
      const line=/(?:第\s*(\d+)\s*小[节節]|bar\s*(\d+)).*?[:：]\s*(.+)/i.exec(original);
      return line?{toolCalls:[{name:'write_section_cues',id:'lyrics',arguments:{lines:[{beat:(Number(line[1]??line[2])-1)*ctx.bar,text:line[3]}]}}]}:{toolCalls:[],text:translate(req.locale,'desk.lyricsModel')};
    }
    if(/变奏|變奏|人性化|移调|移調|\b(?:vary|humanize|transpose)\b/.test(text)&&selection){
      const shift=/(?:transpose|移调|移調)(?:\s+by)?\s*([+-]?\d+)/.exec(text);
      return {toolCalls:[{name:'edit_clip_range',id:'region',arguments:{...clipTarget(text,selection),mode:/humanize|人性化/.test(text)?'humanize':/transpose|移调|移調/.test(text)?'transpose':'variation',semitones:shift?+shift[1]:2,seed:Date.now()%100000}}]};
    }
    let tracks:{id:string;name:string;kind:string;volume:number}[]=[];
    try{tracks=JSON.parse(req.system.split('\n').at(-1)!).tracks??[];}catch{/* 无工程摘要时不能猜测音轨 ID。 */}
    const target=tracks.find(t=>text.includes(t.name.toLowerCase()))??tracks.find(t=>{
      const name=t.name.toLowerCase();
      return (/钢琴|鋼琴|键盘|鍵盤|piano|keys/.test(text)&&/rhodes|piano|keys/.test(name))||
        (/贝斯|貝斯|bass/.test(text)&&/bass/.test(name))||(/主旋律|主奏|lead/.test(text)&&/lead/.test(name))||
        (/鼓|drums?/.test(text)&&t.kind==='drum');
    });
    const writingSolo=/(?:写|寫|生成|创作|創作|做一|compose|write|make|generate|create).*(?:独奏|獨奏|solo)/i.test(text);
    if(target&&!writingSolo&&/静音|靜音|mute|solo|独奏|獨奏|音量|volume|quieter|louder/.test(text)&&!/(?:编曲|編曲|arrangement|伴奏)/.test(text)){
      const volume=Number(/(\d{1,3})\s*[%％]/.exec(text)?.[1]??NaN)/100;
      const patch=/取消静音|取消靜音|unmute/.test(text)?{mute:false}:/静音|靜音|\bmute\b/.test(text)?{mute:true}:
        /solo|独奏|獨奏/.test(text)?{solo:!/(?:取消|unsolo)/.test(text)}:Number.isFinite(volume)&&volume<=1?{volume}:
        /降低|调低|調低|小一|quieter|lower/.test(text)?{volume:Math.max(0,target.volume-.1)}:/提高|调高|調高|大一|louder|raise/.test(text)?{volume:Math.min(1,target.volume+.1)}:null;
      if(patch)return {toolCalls:[{id:'mixtrack',name:'update_track',arguments:{trackId:target.id,...patch}}]};
    }
    const pitches=Array.from(text.matchAll(/(?:^|[^a-z0-9])([a-g][#b]?[0-8])(?=$|[^a-z0-9])/gi),m=>noteNameToMidi(m[1]));
    if(pitches.length>=2&&intent==='create'){
      const track=target??tracks.find(t=>t.kind==='instrument');if(track?.kind==='instrument'){
        const bar=Number(/(?:第\s*(\d+)\s*小[节節]|\bbar\s+(\d+))/.exec(text)?.slice(1).find(Boolean)??1);
        const len=/八分|eighth/.test(text)?.5:/十六分|sixteenth/.test(text)?.25:1;
        return {toolCalls:[{name:'write_phrase',id:'exact_notes',arguments:{trackId:track.id,startBeat:Math.max(0,bar-1)*4,lengthBeats:pitches.length*len,notes:pitches.map((pitch,i)=>({pitch,beat:i*len,length:len*.9,velocity:i%4===0?.85:.7}))}}]};
      }
    }
    const tempoEdit=/^(?:再|只|请|請|把|将|將|set|change|adjust|make it|speed|slow|tempo|bpm|改|調|调|加快|放慢|快一点|慢一点|快一點|慢一點)/i.test(text);
    if(tempoEdit&&!/编曲|編曲|伴奏|arrangement|groove|生成|做一段/.test(text)&&(bpm||/快|慢|faster|slower|speed up|slow down/.test(text)))
      return plan(req,'tempo',style,bars,bpm??Math.max(40,Math.min(240,ctx.bpm+(/慢|slow/.test(text)?-8:8))));
    const whole=/编曲|編曲|伴奏|整首|arrang|groove|backing|整段|写首|寫首/.test(text);
    const action:Action=whole?'arrange':/混音|\bmix\b/.test(text)?'mix':/贝斯|貝斯|bass/.test(text)?'bass':
      /鼓点|鼓點|鼓组|鼓組|drum/.test(text)?'drums':/和弦|chord/.test(text)?'chords':/旋律|melody/.test(text)?'melody':
      bars||detectStyle(text)||/写|寫|做|生成|创作|創作|谱|譜|compose|write|make|create|beat|music|track|song/.test(text)?'arrange':bpm?'tempo':'help';
    const length=bars|| (action==='arrange'?16:Math.min(16,ctx.bars));
    if(intent==='create'&&!whole){
      const layers:Action[]=[];
      for(const [key,pattern] of [['drums',/鼓|drums?/],['bass',/贝斯|貝斯|bass/],['chords',/和弦|chords?/],['melody',/旋律|melody/]] as const)if(pattern.test(text))layers.push(key);
      if(layers.length){
        const calls=layers.flatMap(layer=>plan(req,layer,style,length).toolCalls);
        if(bpm)calls.push(...plan(req,'tempo',style,length,bpm).toolCalls);
        if(/混音|\bmix\b/.test(text))calls.push(...plan(req,'mix',style,length).toolCalls);
        return {toolCalls:calls.map((c,i)=>({...c,id:`part_${i}`}))};
      }
    }
    const result=plan(req,action,style,length,bpm);
    if(whole&&/混音|\bmix\b/.test(text))result.toolCalls.push({id:'finish_mix',name:'suggest_mix',arguments:{apply:true}});
    return result;
  }
}
