/* Hublot_Cheung */
import type {ChatRequest,ProviderConfig} from './types';
import {createProvider} from './providers';
import type {Locale} from '../i18n';
import {translate} from '../i18n';
/** 仅在用户点击时验证；没有工程数据或真实修改工具。 */
export async function checkConnection(config:ProviderConfig,locale:Locale,signal:AbortSignal){
  const provider=createProvider(config);
  const req:ChatRequest={system:'This is a tool compatibility check. Call studio_ping once; after receiving its result reply OK.',locale,signal,
    tools:[{name:'studio_ping',description:'Check that the studio can receive a tool call. No side effects.',parameters:{type:'object',properties:{}}}],
    messages:[{role:'user',content:'Please call studio_ping.'}]};
  const first=await provider.chat(req);
  if(first.toolCalls.length!==1||first.toolCalls[0].name!=='studio_ping')throw Error(translate(locale,'chat.checkText'));
  const call=first.toolCalls[0];
  req.messages.push({role:'assistant',content:first.text??'',toolCalls:[call],replay:first.replay},{role:'tool',toolName:call.name,toolCallId:call.id,content:'{"ok":true}'});
  const final=await provider.chat(req);
  if(!final.text?.trim()||final.toolCalls.length)throw Error(translate(locale,'chat.checkText'));
}
