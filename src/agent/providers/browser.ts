/* Hublot_Cheung · 实际推理只在发送浏览器模型会话时加载。 */
import {Wllama} from '@wllama/wllama/esm/index.js';
import wasm from '@wllama/wllama/esm/single-thread/wllama.wasm?url';
import type {ChatRequest,ChatResponse} from '../types';
import {translate} from '../../i18n';
import {brief,plan,readContext,QuickComposer,type Action,type Style} from './quick';
import {finalFromToolResult} from './mock';

const modelUrl='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_0.gguf';
const bytes=428730208,modelHash='7671c0c304e6ce5a7fc577bcb12aba01e2c155cc2efd29b2213c95b18edaf6ed';
let engine:Wllama|undefined,operation:Promise<unknown>=Promise.resolve();
async function weights(req:ChatRequest){
  const cache=typeof caches==='undefined'?null:await caches.open('pupu-web-model-v1').catch(()=>null);
  const cached=await cache?.match(modelUrl);
  if(cached){const blob=await cached.blob();if(blob.size===bytes)return blob;await cache?.delete(modelUrl);}
  req.progress?.('download',0);
  const r=await fetch(modelUrl,{signal:req.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok||!r.body)throw Error('download');
  const stream=r.body.getReader(),parts:BlobPart[]=[];let size=0,prev=0;
  while(true){const {value,done}=await stream.read();if(done)break;size+=value.length;
    if(size>bytes){await stream.cancel();throw Error('size');}parts.push(value as BlobPart);
    const pct=Math.floor(size*100/bytes);if(pct!==prev){prev=pct;req.progress?.('download',pct);}
  }
  const blob=new Blob(parts);parts.length=0;
  if(blob.size!==bytes)throw Error('size');
  const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
  if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==modelHash)throw Error('integrity');
  req.signal?.throwIfAborted();await cache?.put(modelUrl,new Response(blob)).catch(()=>{/* 配额不足时仍可完成本次推理。 */});
  return blob;
}
async function infer(req:ChatRequest):Promise<ChatResponse>{
  req.signal?.throwIfAborted();
  if(!engine){
    let instance:Wllama|undefined;
    try{
      const blob=await weights(req);req.signal?.throwIfAborted();req.progress?.('load');
      instance=new Wllama({'single-thread/wllama.wasm':wasm},{suppressNativeLog:true,logger:{log(){},debug(){},warn(){},error(){}}});
      await instance.loadModel([blob],{n_ctx:1024,n_threads:1,n_batch:64,seed:42});
      engine=instance;
    }catch{if(instance)await instance.exit().catch(()=>{});req.signal?.throwIfAborted();throw Error(translate(req.locale,'web.loadFail'));}
  }
  req.signal?.throwIfAborted();req.progress?.('infer');
  const request=brief(req),ctx=readContext(req),history=req.messages.filter(m=>m.role==='user').slice(-3,-1).map(m=>m.content.slice(0,80)).join('; ');
  const safe=(s:string)=>s.replace(/[<>|]/g,' ');
  // 每个决策只采样一个数字，永远不会把模型生成的脚本或任意 JSON 当作工具参数。
  async function choose(labels:string[]){
    const options=labels.map((s,i)=>`${i}: ${s}`).join('\n');
    const prompt=`<|im_start|>system\nSelect the best option for the latest music request. Reply with its number only.\n${options}<|im_end|>\n<|im_start|>user\nPrevious: ${safe(history)}\nLatest: ${safe(request.text.slice(0,480))}<|im_end|>\n<|im_start|>assistant\n`;
    const answer=await engine!.createCompletion(prompt,{nPredict:1,sampling:{temp:0,grammar:`root ::= [0-${labels.length-1}]`},abortSignal:req.signal});
    req.signal?.throwIfAborted();if(!/^\d$/.test(answer.trim())||Number(answer)>=labels.length)throw Error(translate(req.locale,'web.planFail'));return Number(answer);
  }
  const actions:Action[]=['arrange','tempo','drums','bass','chords','melody','mix','help'];
  const classified=actions[await choose(['complete song, backing track or arrangement / 整段作曲','change tempo only / 改变速度','drum pattern only / 鼓点','bass line only / 贝斯','chord progression only / 和弦','lead melody only / 旋律','mix the tracks / 混音','unclear, explanation or unrelated'])];
  // 明确的范围优先于小模型推测，避免将「只改速度」误判成覆盖当前编曲，或反之。
  const action=/only (?:change|adjust) (?:the )?tempo|只(?:改|调整|調整)(?:变|變)?速度/.test(request.text)?'tempo':
    /(?:write|create|compose|make).{0,60}(?:arrangement|song|groove|backing)|(?:做|写|創作|创作|生成|寫).{0,45}(?:伴奏|编曲|編曲|整首)/.test(request.text)?'arrange':classified;
  const styles:Style[]=['lofi','house','trap','cinematic','world','synthwave'];
  const style=['help','mix','tempo'].includes(action)?request.style:styles[await choose(['lo-fi, calm cafe','house, dance club','trap, hip hop','cinematic, orchestral','world, tropical beach','synthwave, retro neon'])];
  const relative=action==='tempo'?(/慢|slow/i.test(request.text)?Math.max(40,ctx.bpm-8):/快|fast|speed up/i.test(request.text)?Math.min(240,ctx.bpm+8):undefined):undefined;
  return plan(req,action,request.explicitStyle??style,request.bars||8,request.bpm??relative);
}
export async function browserChat(req:ChatRequest):Promise<ChatResponse>{
  if(req.messages.at(-1)?.role==='tool')return finalFromToolResult(req,req.locale)??{toolCalls:[]};
  if(/歌词|歌詞|\blyrics?\b|变奏|變奏|人性化|移调|移調|续写|續寫|\b(?:vary|extend|humanize|transpose)\b/i.test(req.messages.filter(m=>m.role==='user').at(-1)?.content??''))return new QuickComposer().chat(req);
  const next=operation.then(()=>infer(req));operation=next.catch(()=>{});return next;
}
