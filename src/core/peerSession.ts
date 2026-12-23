/* Hublot_Cheung · 手动交换 WebRTC 协商文本，工程内容走两端之间的有序数据通道。 */
import {create} from 'zustand';
import {ProjectSchema,type Project} from './schema';
import {makeId} from './id';
import {archiveProject} from './projectLibrary';
import {useProjectStore} from '../store/useProjectStore';
type Phase='idle'|'gathering'|'waiting'|'live'|'conflict'|'closed'|'failed';
export const usePeer=create<{phase:Phase;code:string;role:'host'|'guest'|null;rev:number;error:string}>(()=>({phase:'idle',code:'',role:null,rev:0,error:''}));
const state=usePeer.setState;
let peer:RTCPeerConnection|undefined,channel:RTCDataChannel|undefined,unsub:(()=>void)|undefined,timer:ReturnType<typeof setTimeout>|undefined;
let applying=false,localId='',remoteHead:Project|undefined,rev=0,dirty=false,pending=false,pendingDraft:Project|undefined,out=Promise.resolve(),epoch=0;
function reset(){epoch++;clearTimeout(timer);unsub?.();unsub=undefined;const old=peer;peer=undefined;channel?.close();channel=undefined;old?.close();out=Promise.resolve();pending=false;dirty=false;remoteHead=undefined;pendingDraft=undefined;localId='';rev=0;}
export function leavePeer(){reset();state({phase:'idle',code:'',role:null,rev:0,error:''});}
function fail(){reset();state({phase:'failed',code:'',error:'desk.peerFail'});}
const max=6*1024*1024;
async function transmit(value:unknown){
  const dc=channel,version=epoch;if(dc?.readyState!=='open')return;const data=new TextEncoder().encode(JSON.stringify(value));if(data.length>max)throw Error('desk.peerSize');
  out=out.then(async()=>{if(version!==epoch||dc.readyState!=='open')return;dc.send('pupu:'+data.length);
    for(let i=0;i<data.length;i+=12000){while(dc.bufferedAmount>256000&&dc.readyState==='open'&&version===epoch)await new Promise(ok=>setTimeout(ok,12));
      if(dc.readyState!=='open'||version!==epoch)return;dc.send(data.subarray(i,i+12000));}
  });await out;
}
function send(value:unknown){void transmit(value).catch(fail);}
function flush(){
  if(!dirty||usePeer.getState().phase!=='live'||!localId)return;
  const p=useProjectStore.getState().project;if(p.id!==localId){leavePeer();return;}
  if(usePeer.getState().role==='host'){dirty=false;rev++;state({rev});send({type:'head',rev,project:p});}
  else if(!pending){dirty=false;pending=true;pendingDraft=p;send({type:'change',base:rev,project:p});}
}
function listen(){unsub=useProjectStore.subscribe((s,old)=>{
  if(applying||s.project===old.project||!localId)return;
  if(s.project.id!==localId){leavePeer();return;}
  dirty=true;clearTimeout(timer);timer=setTimeout(flush,180);
});}
function adopt(p:Project){
  applying=true;try{const store=useProjectStore.getState();if(!localId){localId=makeId('proj');store.replaceProject({...p,id:localId},{pushHistory:false});}
    else store.applyDraft({...p,id:localId});}finally{applying=false;}
}
export async function acceptPeerHead(){
  if(!remoteHead)return;const version=epoch,p=useProjectStore.getState().project;
  await archiveProject({...p,id:makeId('proj'),name:p.name+' (local copy)'});
  if(version!==epoch||!remoteHead)return;adopt(remoteHead);remoteHead=undefined;pending=false;dirty=false;state({phase:'live',rev});
}
function receive(raw:unknown){
  const m=raw as {type?:string;rev?:number;base?:number;project?:unknown;ack?:boolean};
  const role=usePeer.getState().role;
  if(role==='host'&&m.type==='change'){
    const p=ProjectSchema.parse(m.project);flush();
    if(m.base!==rev){send({type:'head',rev,project:useProjectStore.getState().project});return;}
    adopt(p);rev++;state({rev});send({type:'head',rev,ack:true,project:useProjectStore.getState().project});return;
  }
  if(role==='guest'&&m.type==='head'&&Number.isSafeInteger(m.rev)&&m.rev!>=rev){
    const p=ProjectSchema.parse(m.project);rev=m.rev!;
    if(usePeer.getState().phase==='conflict'||(!m.ack&&(dirty||pending))){remoteHead=p;state({phase:'conflict',rev});return;}
    if(m.ack&&pendingDraft&&useProjectStore.getState().project!==pendingDraft){dirty=true;}else adopt(p);
    pending=false;pendingDraft=undefined;state({phase:'live',rev});flush();
  }
}
function wire(dc:RTCDataChannel){
  channel=dc;dc.binaryType='arraybuffer';let packet:Uint8Array|undefined,offset=0;
  dc.onmessage=e=>{if(dc!==channel)return;try{
    if(typeof e.data==='string'){if(packet||!/^pupu:\d+$/.test(e.data))throw Error();const n=Number(e.data.slice(5));if(n<1||n>max)throw Error();packet=new Uint8Array(n);offset=0;return;}
    if(!(e.data instanceof ArrayBuffer)||!packet||!e.data.byteLength||e.data.byteLength>packet.length-offset)throw Error();packet.set(new Uint8Array(e.data),offset);offset+=e.data.byteLength;
    if(offset===packet.length){const s=new TextDecoder().decode(packet);packet=undefined;receive(JSON.parse(s));}
  }catch{fail();}};
  let opened=false;const onOpen=()=>{if(dc!==channel||opened)return;opened=true;const hosting=usePeer.getState().role==='host';
    state({phase:hosting?'live':'waiting',code:'',error:''});listen();if(hosting){localId=useProjectStore.getState().project.id;send({type:'head',rev:0,project:useProjectStore.getState().project});}};
  dc.onopen=onOpen;if(dc.readyState==='open')onOpen();
  dc.onclose=()=>{if(dc===channel){reset();state({phase:'closed',code:'',error:''});}};
}
function setup(role:'host'|'guest'){
  leavePeer();if(typeof RTCPeerConnection==='undefined')throw Error('desk.peerFail');
  const pc=peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  state({role,phase:'gathering'});pc.onconnectionstatechange=()=>{if(pc===peer&&pc.connectionState==='failed')fail();};
  return pc;
}
function parse(code:string,type:'offer'|'answer'):RTCSessionDescriptionInit{
  if(code.length>180000)throw Error('desk.peerFail');const v=JSON.parse(code);
  if(v.app!=='pupu-session-v1'||v.type!==type||typeof v.sdp!=='string')throw Error('desk.peerFail');return {type,sdp:v.sdp};
}
async function gather(pc:RTCPeerConnection,desc:RTCSessionDescriptionInit){
  await pc.setLocalDescription(desc);if(pc.iceGatheringState!=='complete')await new Promise<void>(ok=>{
    const done=()=>{clearTimeout(t);pc.removeEventListener('icegatheringstatechange',event);ok();},event=()=>{if(pc.iceGatheringState==='complete')done();},t=setTimeout(done,3200);pc.addEventListener('icegatheringstatechange',event);
  });if(pc!==peer||!pc.localDescription)return;
  state({phase:'waiting',code:JSON.stringify({app:'pupu-session-v1',type:pc.localDescription.type,sdp:pc.localDescription.sdp})});
}
export async function hostPeer(){try{const pc=setup('host');wire(pc.createDataChannel('pupu-project'));await gather(pc,await pc.createOffer());}catch{fail();}}
export async function joinPeer(code:string){try{const desc=parse(code,'offer'),pc=setup('guest');pc.ondatachannel=e=>wire(e.channel);await pc.setRemoteDescription(desc);await gather(pc,await pc.createAnswer());}catch{fail();}}
export async function answerPeer(code:string){try{if(!peer||usePeer.getState().role!=='host')throw Error();await peer.setRemoteDescription(parse(code,'answer'));}catch{state({error:'desk.peerFail'});}}
