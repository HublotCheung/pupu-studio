/* Hublot_Cheung */
import {strToU8,strFromU8,unzipSync,zipSync} from 'fflate';
import {z} from 'zod';
import {getUserAssetRecord,saveUserAsset} from '../audio/userAssets';
import {downloadBlob} from '../audio/wav';
import {ProjectSchema,type Project} from './schema';
import {importCopy} from './projectLibrary';
import {getVisual,saveVisual} from './visualTrack';
import {activeReference} from '../audio/musicReferences';
import {portableScore,restoreScore} from '../audio/portableScore';
const LIMIT=200*1024*1024;
const metaSchema=z.object({id:z.string().startsWith('user:'),name:z.string(),sampleRate:z.number().positive(),channels:z.number().int().positive(),durationSec:z.number().nonnegative()});
// 只处理工程中的音频引用，不替换用户命名的项目或音轨。
function references(p:Project,visit:(id:string)=>string){
  for(const t of p.tracks){
    for(const c of t.clips)if(c.kind==='audio')c.assetId=visit(c.assetId);
    if(typeof t.instrument.params?.sampleAssetId==='string')t.instrument.params.sampleAssetId=visit(t.instrument.params.sampleAssetId);
  }
  for(const s of [...p.master.inserts,...p.buses.flatMap(b=>b.inserts),...p.tracks.flatMap(t=>t.inserts)])
    if(typeof s.params.irAssetId==='string')s.params.irAssetId=visit(s.params.irAssetId);
}
export async function exportBundle(p:Project){
  const ids=new Set<string>();references(structuredClone(p),id=>{if(id.startsWith('user:'))ids.add(id);return id;});
  const files:Record<string,Uint8Array>={},assets=[],project=strToU8(JSON.stringify(p));let size=project.byteLength;
  const ref=await activeReference(p);if(ref){const data=strToU8(JSON.stringify(portableScore(ref)));size+=data.length;if(size>LIMIT)throw Error('space.bundleSize');files['reference.json']=data;}
  for(const id of ids){const record=await getUserAssetRecord(id);if(!record)throw Error('space.audioMissing');
    size+=record.data.byteLength;if(size>LIMIT)throw Error('space.bundleSize');
    const {data,createdAt:_,...meta}=record;files[`audio/${assets.length}.bin`]=new Uint8Array(data);assets.push(meta);}
  const visuals=[];for(const id of new Set(p.visuals?.map(v=>v.assetId))){const blob=await getVisual(id);if(!blob)throw Error('desk.visualMissing');size+=blob.size;if(size>LIMIT)throw Error('space.bundleSize');files[`visual/${visuals.length}.bin`]=new Uint8Array(await blob.arrayBuffer());visuals.push({id,mime:blob.type});}
  files['project.json']=project;files['bundle.json']=strToU8(JSON.stringify({version:1,author:'Hublot_Cheung',assets,visuals}));
  const zip=zipSync(files,{level:0});downloadBlob(new Blob([new Uint8Array(zip).buffer],{type:'application/zip'}),`${p.name.replace(/[/\\]/g,'_')||'project'}.pupu.zip`);
}
export async function importProjectFile(file:File):Promise<Project>{
  if(file.size>LIMIT)throw Error('space.bundleSize');
  if(!file.name.toLowerCase().endsWith('.zip'))return importCopy(JSON.parse(await file.text()));
  let total=0;const entries=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:e=>{
    if(!/^(project\.json|bundle\.json|reference\.json|(?:audio|visual)\/\d+\.bin)$/.test(e.name))return false;
    total+=e.originalSize;if(total>LIMIT)throw Error('space.bundleSize');return true;
  }});
  const {assets,visuals}=z.object({version:z.literal(1),assets:z.array(metaSchema).max(2048),visuals:z.array(z.object({id:z.string().startsWith('visual:'),mime:z.string().regex(/^(?:image\/(?:jpeg|png|webp)|video\/[a-z0-9.+-]+)$/i)})).max(256).default([])}).parse(JSON.parse(strFromU8(entries['bundle.json'])));
  const project=ProjectSchema.parse(JSON.parse(strFromU8(entries['project.json']))), remap=new Map<string,string>();
  const score=entries['reference.json']?portableScore(JSON.parse(strFromU8(entries['reference.json']))):undefined;
  if(assets.some((_,i)=>!entries[`audio/${i}.bin`]?.length))throw Error('space.audioMissing');
  if(visuals.some((_,i)=>!entries[`visual/${i}.bin`]?.length)||project.visuals?.some(v=>!visuals.some(f=>f.id===v.assetId)))throw Error('desk.visualMissing');
  const picture=new Map<string,string>();for(const [i,v] of visuals.entries())picture.set(v.id,await saveVisual(new Blob([new Uint8Array(entries[`visual/${i}.bin`]).buffer],{type:v.mime})));
  project.visuals?.forEach(v=>{v.assetId=picture.get(v.assetId)!;});
  for(const [i,meta] of assets.entries()){const r=await saveUserAsset(meta.name,new Uint8Array(entries[`audio/${i}.bin`]).buffer,meta,true);remap.set(meta.id,r.id);}
  references(project,id=>{if(id.startsWith('user:')&&!remap.has(id))throw Error('space.audioMissing');return remap.get(id)??id;});
  project.referenceLink=score?await restoreScore(score):undefined;return importCopy(project);
}
