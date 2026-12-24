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
let digitTokens:number[]|undefined;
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
  // Decode only legal musical tokens from the model's actual next-token probabilities.
  // Some GGUF/tokenizer combinations emit whitespace or terminal text in grammar-mode completions.
  if(!digitTokens){const ids:number[]=[];for(let i=0;i<8;i++)ids.push(await engine.lookupToken(String(i)));if(ids.some(x=>x<0))throw Error(translate(req.locale,'web.planFail'));digitTokens=ids;}
  const prefix=async(text:string)=>{req.signal?.throwIfAborted();await engine!.kvClear();await engine!.decode(await engine!.tokenize(text,true),{abortSignal:req.signal});};
  async function digit(count:number,creative=false,previous=-1){
    const ids=digitTokens!.slice(0,count),scores=async(k:number)=>(await engine!.getLogits(k)).filter(x=>ids.includes(x.token)&&Number.isFinite(x.p));
    let options=await scores(256);if(!options.length)options=await scores(-1);if(!options.length)throw Error(translate(req.locale,'web.planFail'));
    if(!creative)return ids.indexOf(options.reduce((a,b)=>a.p>b.p?a:b).token);
    const peak=Math.max(...options.map(x=>x.p));const weights=options.map(x=>Math.pow(x.p/(peak||1),.85)*(ids.indexOf(x.token)===previous?.55:1));let draw=Math.random()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<options.length;i++){draw-=weights[i];if(draw<=0)return ids.indexOf(options[i].token);}return ids.indexOf(options[0].token);
  }
  async function choose(labels:string[]){
    const options=labels.map((s,i)=>`${i}: ${s}`).join('\n');
    const prompt=`<|im_start|>system\nSelect the best option for the latest music request. Reply with its number only.\n${options}<|im_end|>\n<|im_start|>user\nPrevious: ${safe(history)}\nLatest: ${safe(request.text.slice(0,480))}<|im_end|>\n<|im_start|>assistant\n`;
    await prefix(prompt);return digit(labels.length);
  }
  async function writeHook(){
    // Constrain the syntax, not the notes: Qwen chooses every scale degree and harmonic root.
    const prompt=`<|im_start|>system\nCompose an original hook of six scale degrees (0=tonic to 6), four harmonic roots in the same notation, then a texture (0=sparse,1=balanced,2=driving). Use stepwise motion and an answering leap, shaped around the brief.<|im_end|>\n<|im_start|>user\n${safe(request.text.slice(0,430))}\n${safe(req.musicalContext??`${ctx.key} ${ctx.scale} at ${ctx.bpm} BPM`)}<|im_end|>\n<|im_start|>assistant\n{"motif":[`;
    await prefix(prompt);const values:number[]=[];
    for(let i=0;i<11;i++){req.signal?.throwIfAborted();const v=await digit(i===10?3:7,true,values.at(-1));values.push(v);
      if(i<10){const next=i===5?'],"degrees":[':i===9?'],"texture":':',';await engine!.decode([digitTokens![v],...await engine!.tokenize(next,false)],{abortSignal:req.signal});}}
    return {motif:values.slice(0,6),degrees:values.slice(6,10),texture:(['sparse','balanced','driving'] as const)[values[10]]};
  }
  if(req.musicAction==='inspire')return {toolCalls:[{id:'web_hook',name:'produce_from_reference',arguments:{mode:'inspire',style:request.style,...await writeHook()}}]};
  const actions:Action[]=['arrange','tempo','drums','bass','chords','melody','mix','help'];
  const classified=actions[await choose(['complete song, backing track or arrangement / 整段作曲','change tempo only / 改变速度','drum pattern only / 鼓点','bass line only / 贝斯','chord progression only / 和弦','lead melody only / 旋律','mix the tracks / 混音','unclear, explanation or unrelated'])];
  // 明确的范围优先于小模型推测，避免将「只改速度」误判成覆盖当前编曲，或反之。
  const action=/only (?:change|adjust) (?:the )?tempo|只(?:改|调整|調整)(?:变|變)?速度/.test(request.text)?'tempo':
    /(?:write|create|compose|make).{0,60}(?:arrangement|song|groove|backing)|(?:做|写|創作|创作|生成|寫).{0,45}(?:伴奏|编曲|編曲|整首)/.test(request.text)?'arrange':classified;
  const styles:Style[]=['lofi','house','trap','cinematic','world','synthwave'];
  const style=['help','mix','tempo'].includes(action)?request.style:styles[await choose(['lo-fi, calm cafe','house, dance club','trap, hip hop','cinematic, orchestral','world, tropical beach','synthwave, retro neon'])];
  const relative=action==='tempo'?(/慢|slow/i.test(request.text)?Math.max(40,ctx.bpm-8):/快|fast|speed up/i.test(request.text)?Math.min(240,ctx.bpm+8):undefined):undefined;
  const result=plan(req,action,request.explicitStyle??style,request.bars||8,request.bpm??relative);
  if(action==='arrange'){const hook=await writeHook();for(const c of result.toolCalls)if(c.name==='generate_arrangement')Object.assign(c.arguments,hook);}
  return result;
}
export async function browserChat(req:ChatRequest):Promise<ChatResponse>{
  if(req.musicAction&&req.musicAction!=='inspire')return new QuickComposer().chat(req);
  if(req.messages.at(-1)?.role==='tool')return finalFromToolResult(req,req.locale)??{toolCalls:[]};
  if(/歌词|歌詞|\blyrics?\b|变奏|變奏|人性化|移调|移調|续写|續寫|\b(?:vary|extend|humanize|transpose)\b/i.test(req.messages.filter(m=>m.role==='user').at(-1)?.content??''))return new QuickComposer().chat(req);
  const next=operation.then(()=>infer(req));operation=next.catch(()=>{});return next;
}
