/* Hublot_Cheung · Soundverse Enterprise apiv2. Credentials only go to the selected official route or local connector. */
export const SV='https://apiv2.soundverse.ai';
export type Connection='direct'|'local';
export interface Field {type?:string|string[];enum?:unknown[];default?:unknown;minimum?:number;maximum?:number;maxLength?:number;description?:string;anyOf?:Field[]}
export interface Tool {id:string;model:string;operation:string;input_schema?:{properties?:Record<string,Field>;required?:string[]};route?:string}
type Json=Record<string,unknown>;
export class SoundverseClient{
  constructor(private key:string,private connection:Connection){}
  async call(path:string,signal:AbortSignal,init:RequestInit={}):Promise<Json>{
    if(!this.key.trim()||!/^\/(?:v1|trace\/v3)\//.test(path))throw Error('music.svInvalid');
    const prefix=this.connection==='direct'?SV:document.querySelector('meta[name="pupu-model-bridge"][content="same-origin"]')?'/api/soundverse':'http://127.0.0.1:8788/api/soundverse';
    const response=await fetch(prefix+path,{...init,headers:{...init.headers,Authorization:`Bearer ${this.key.trim()}`},signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
    const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(`Soundverse HTTP ${response.status} · ${typeof data?.error==='string'?data.error.slice(0,80):'request failed'}`);if(!data||typeof data!=='object')throw Error('music.svInvalid');return data;
  }
  async tools(signal:AbortSignal){
    const data=await this.call('/v1/tools?include_schemas=true',signal),rows=Array.isArray(data)?data:data.tools??data.items;
    if(!Array.isArray(rows))throw Error('music.svInvalid');
    return rows.filter(t=>typeof t?.id==='string'&&typeof t?.operation==='string').map((t):Tool=>({id:t.id,model:String(t.model??''),operation:t.operation,input_schema:typeof t.input_schema==='string'?JSON.parse(t.input_schema):t.input_schema}));
  }
  async upload(file:File,signal:AbortSignal){const form=new FormData();form.set('file',file);const r=await this.call('/v1/files',signal,{method:'POST',body:form});if(typeof r.file_id!=='string')throw Error('music.svInvalid');return r.file_id;}
  async submit(tool:Tool,fields:Json,license:string,nonce:string,signal:AbortSignal){
    const trace=tool.route?.startsWith('/trace/v3/'),body=trace?fields:tool.route?{...fields,license}:{tool_id:tool.id,license,payload_json:JSON.stringify(fields)};
    const r=await this.call(tool.route??'/v1/generations',signal,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':nonce,'X-Soundverse-Strict-Inputs':'true'},body:JSON.stringify(body)});
    const nested=(r.data??{}) as Json,id=r.task_id??r.job_id??r.id??nested.job_id;if(typeof id!=='string'||!/^[\w.-]+$/.test(id))throw Error('music.svInvalid');return {id:trace?'trace:'+id:id,consent:typeof r.consent_id==='string'?r.consent_id:undefined};
  }
  async wait(id:string,signal:AbortSignal,status:(s:string)=>void){
    const trace=id.startsWith('trace:'),path=trace?'/trace/v3/jobs/'+encodeURIComponent(id.slice(6)):'/v1/generations/'+encodeURIComponent(id);
    let interval=trace?5000:1200;while(true){signal.throwIfAborted();const response=await this.call(path,signal),r=(trace?response.data:response) as Json;
      const s=String(r.status).toLowerCase();status(s);if(s==='completed'||s==='succeeded'){if(!trace)return r;let result=r.results;if(r.results_complete===false){const u=new URL(String(r.results_url),SV);if(u.origin!==SV||u.pathname!==path+'/results')throw Error('music.svInvalid');result=await this.call(u.pathname+u.search,signal);}return {output:{text:JSON.stringify(result,null,2)},status:'completed'};}
      if(['failed','cancelled','canceled','rejected'].includes(s))throw Error(`Soundverse · ${s}: ${String(r.error_message??r.error??'').slice(0,240)}`);
      await new Promise<void>((ok,no)=>{const cancel=()=>{clearTimeout(timer);no(new DOMException('Cancelled','AbortError'));},timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);ok();},interval);signal.addEventListener('abort',cancel,{once:true});});interval=Math.min(8000,interval*1.4);
    }
  }
  async resolve(id:string,signal:AbortSignal){
    const r=await this.call('/v1/files/'+encodeURIComponent(id)+'/url',signal);const u=new URL(String(r.url));if(u.protocol!=='https:'||u.username||u.password)throw Error('music.svInvalid');return {url:u.href,mime:String(r.mime_type??'application/octet-stream')};
  }
}
export function publicOutput(r:Json){
  const out=(r.output??{}) as Json;const files=new Set<string>();
  function walk(x:unknown,depth:number){if(!x||typeof x!=='object'||depth>15)return;for(const [k,v] of Object.entries(x)){
    if(k==='file_id'&&typeof v==='string'&&/^[\w.-]+$/.test(v))files.add(v);else if(typeof v==='object')walk(v,depth+1);}}
  walk(out.assets,0);let meta=out.metadata_json;
  if(typeof meta==='string')try{meta=JSON.parse(meta);}catch{meta=undefined;}walk(meta,0);
  return {text:typeof out.text==='string'?out.text:'',files:[...files],voiceId:typeof meta==='object'&&meta?String((meta as Json).vocal_id??''):''};
}
export function fieldsFor(tool:Tool){const fields=tool.input_schema?.properties??{};
  return Object.entries(fields).map(([key,x])=>({key,field:x.anyOf?.find(f=>f.type!=='null')??x,required:tool.input_schema?.required?.includes(key)??false}));
}
