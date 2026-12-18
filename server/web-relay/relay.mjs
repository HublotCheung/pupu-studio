/* Hublot_Cheung · 无数据库、无服务商密钥、无请求日志；仅转发显式授权的目标。 */
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
const origin='https://hublotcheung.github.io';
const allowed=new Set([
  'https://chat.ecnu.edu.cn/open/api/v1','https://api.openai.com/v1','https://openrouter.ai/api/v1',
  'https://api.deepseek.com/v1','https://dashscope.aliyuncs.com/compatible-mode/v1','https://api.moonshot.cn/v1',
  'https://open.bigmodel.cn/api/paas/v4','https://ark.cn-beijing.volces.com/api/v3','https://api.minimax.chat/v1',
  'https://api.x.ai/v1','https://api.mistral.ai/v1',
].map(base=>base+'/chat/completions').concat('https://api.anthropic.com/v1/messages'));
let active=0;
createServer(async(req,res)=>{
  const reply=(status,error)=>{if(!res.destroyed&&!res.headersSent){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({error}));}};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.url==='/'){res.setHeader('Content-Type','text/plain; charset=utf-8');return res.end('Pupu Studio · Model relay · Hublot_Cheung');}
  if(req.url!=='/v1/compose')return reply(404,'path');
  if(req.headers.origin!==origin)return reply(403,'origin');
  res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, x-pupu-target, x-api-key, anthropic-version, x-goog-api-key, anthropic-dangerous-direct-browser-access');res.writeHead(204);return res.end();}
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return reply(405,'method');
  const target=req.headers['x-pupu-target'];
  if(typeof target!=='string'||(!allowed.has(target)&&!/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[a-z0-9._-]+:generateContent$/.test(target)))return reply(422,'bridge_target');
  if(!req.headers.authorization&&!req.headers['x-api-key']&&!req.headers['x-goog-api-key'])return reply(401,'key_required');
  if(active>=24)return reply(429,'busy');active++;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),85000);res.on('close',()=>controller.abort());
  try{
    let count=0;const chunks=[];for await(const chunk of req){count+=chunk.length;if(count>24*1024*1024)return reply(413,'size');chunks.push(chunk);}
    const headers={'content-type':'application/json'};for(const k of ['authorization','x-api-key','x-goog-api-key','anthropic-version'])if(typeof req.headers[k]==='string')headers[k]=req.headers[k];
    const response=await fetch(target,{method:'POST',headers,body:Buffer.concat(chunks),redirect:'error',signal:controller.signal});
    if(!response.ok){await response.body?.cancel();return reply(response.status,'upstream_http');}
    res.writeHead(200,{'Content-Type':'application/json'});if(!response.body)return res.end();for await(const chunk of Readable.fromWeb(response.body)){if(res.destroyed)break;res.write(chunk);}res.end();
  }catch{reply(controller.signal.aborted?504:502,'relay_upstream');if(res.headersSent&&!res.writableEnded)res.end();}
  finally{clearTimeout(timer);active--;}
}).listen(Number(process.env.PORT||8080),'0.0.0.0');
