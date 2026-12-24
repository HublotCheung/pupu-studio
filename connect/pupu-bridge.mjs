/* Hublot_Cheung · Node.js 22+ · node pupu-bridge.mjs */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const published='https://hublotcheung.github.io', app='/pupu-studio/', port=Number(process.env.PUPU_BRIDGE_PORT||8788);
const local=`http://127.0.0.1:${port}`, api='/api/studio-link';
const sources=new Set([published,local,`http://localhost:${port}`]);
if(process.env.PUPU_STUDIO_ORIGIN)sources.add(new URL(process.env.PUPU_STUDIO_ORIGIN).origin);
const bases=['https://api.openai.com/v1','https://api.anthropic.com','https://generativelanguage.googleapis.com/v1beta','https://openrouter.ai/api/v1','https://chat.ecnu.edu.cn/open/api/v1',
  'https://api.deepseek.com/v1','https://dashscope.aliyuncs.com/compatible-mode/v1','https://api.moonshot.cn/v1',
  'https://open.bigmodel.cn/api/paas/v4','https://ark.cn-beijing.volces.com/api/v3','https://api.minimax.chat/v1',
  'https://api.x.ai/v1','https://api.mistral.ai/v1','http://localhost:11434/v1','http://127.0.0.1:11434/v1'];
if(process.env.PUPU_MODEL_BASE)bases.push(process.env.PUPU_MODEL_BASE.trim().replace(/\/+$/,''));
const root=process.argv.includes('--local-dist')?await realpath(resolve('dist')):null;
const mime={'.html':'text/html; charset=utf-8','.json':'application/json','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav','.wasm':'application/wasm','.mjs':'text/javascript','.mp3':'audio/mpeg'};
const keyHeaders=['authorization','x-api-key','x-goog-api-key','anthropic-version'];
function allowed(target){
  for(const b of bases){
    if(!target.startsWith(b+'/'))continue;
    const suffix=target.slice(b.length);
    if(suffix==='/chat/completions'||suffix==='/v1/messages'||(b.endsWith('/v1')&&suffix==='/messages')||/^\/models\/[a-zA-Z0-9._-]+:generateContent$/.test(suffix))return true;
  }
  return false;
}
createServer(async(req,res)=>{
  const fail=(status,code)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({error:code}));};
  try{
    if(![`localhost:${port}`,`127.0.0.1:${port}`].includes(req.headers.host))return fail(403,'host');
    const origin=req.headers.origin, path=new URL(req.url,local).pathname;
    if(origin&&!sources.has(origin))return fail(403,'origin');
    if(origin)res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Vary','Origin');res.setHeader('X-Content-Type-Options','nosniff');
    if(path.startsWith('/api/soundverse/')){
      res.setHeader('Cache-Control','no-store');res.setHeader('Access-Control-Allow-Private-Network','true');
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','authorization, content-type, idempotency-key, x-soundverse-strict-inputs');
      if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
      if(req.method==='POST'&&!sources.has(origin)||!/^Bearer \S+$/.test(req.headers.authorization??''))return fail(403,'origin_or_key');
      const suffix=path.slice('/api/soundverse'.length),read=/^\/v1\/(?:tools(?:\/[\w-]+)?|generations(?:\/[\w-]+)?|files\/[\w-]+\/(?:url|download)|account\/balance|voice-clone-consents\/[\w-]+)$/,
        create=/^\/v1\/(?:files|generations|audio-inpainting|voice-clones|voice-clone-consents\/[\w-]+\/revoke|song-translations|beat-swaps|karaoke-tracks|drumless-mixes|revoicings|instrument-layers|hummed-songs|trending-songs|voice-songs|genre-remixes|midi-songs|vocal-layers)$/;
      if(!(req.method==='GET'&&(read.test(suffix)||/^\/trace\/v3\/jobs\/[\w-]+(?:\/results)?$/.test(suffix))||req.method==='POST'&&(create.test(suffix)||/^\/trace\/v3\/(?:search|comprehensive1|comprehensive2|cover|remix|genre|lyrics|melody|sample|timbre)$/.test(suffix))))return fail(404,'route');
      const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>65*1024**2)return fail(413,'too_large');chunks.push(c);}
      const hs={authorization:req.headers.authorization};for(const k of ['content-type','idempotency-key','x-soundverse-strict-inputs'])if(typeof req.headers[k]==='string')hs[k]=req.headers[k];
      const query=new URL(req.url,local).searchParams.get('include_schemas')==='true'?'?include_schemas=true':'';
      const upstream=await fetch('https://apiv2.soundverse.ai'+suffix+query,{method:req.method,headers:hs,body:req.method==='POST'?Buffer.concat(chunks):undefined,redirect:'error',signal:AbortSignal.timeout(120000)});
      res.writeHead(upstream.status,{'content-type':'application/json'});return res.end(JSON.stringify(await upstream.json().catch(()=>({error:'upstream_response'}))));
    }
    if(path===api){
      res.setHeader('Cache-Control','no-store');
      if(req.method==='OPTIONS'){
        res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers',['content-type','x-pupu-target',...keyHeaders].join(', '));
        res.setHeader('Access-Control-Allow-Private-Network','true');res.writeHead(204);return res.end();
      }
      if(req.method==='GET'){res.setHeader('content-type','application/json');return res.end('{"service":"pupu-bridge","version":1}');}
      if(req.method!=='POST'||!sources.has(origin)||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin');
      const target=req.headers['x-pupu-target'];if(typeof target!=='string'||!allowed(target))return fail(422,'bridge_target');
      const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>25*1024*1024)return fail(413,'too_large');chunks.push(c);}
      const headers={'content-type':'application/json'};for(const k of keyHeaders)if(typeof req.headers[k]==='string')headers[k]=req.headers[k];
      const cancel=new AbortController();res.on('close',()=>cancel.abort());const timeout=setTimeout(()=>cancel.abort(),115000);
      try{
        const upstream=await fetch(target,{method:'POST',headers,body:Buffer.concat(chunks),redirect:'error',signal:cancel.signal});
        if(!upstream.ok)return fail(upstream.status,'upstream_http');
        const json=await upstream.json();res.setHeader('content-type','application/json');res.end(JSON.stringify(json));
      }catch{if(!res.destroyed)fail(cancel.signal.aborted?504:502,'bridge_upstream');}
      finally{clearTimeout(timeout);}return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD')return fail(405,'method');
    if(path==='/'){res.writeHead(302,{Location:app});return res.end();}
    if(!path.startsWith(app))return fail(404,'path');
    const item=decodeURIComponent(path.slice(app.length))||'index.html';
    if(!item.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!s.startsWith('.')&&!s.includes('\\')))return fail(404,'path');
    const html=item==='index.html',inject=s=>s.replace('</head>','<meta name="pupu-model-bridge" content="same-origin"></head>');
    if(root){
      const file=await realpath(resolve(root,item)).catch(()=>null);if(!file||!file.startsWith(root+sep)||!(await stat(file)).isFile())return fail(404,'asset');
      res.setHeader('content-type',mime[extname(file)]||'application/octet-stream');
      if(html)return res.end(inject(await readFile(file,'utf8')));return createReadStream(file).pipe(res);
    }
    const upstream=await fetch(published+app+item.split('/').map(encodeURIComponent).join('/'),{redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!upstream.ok)return fail(upstream.status,'studio_asset');
    res.setHeader('content-type',upstream.headers.get('content-type')||mime[extname(item)]||'application/octet-stream');
    res.setHeader('cache-control',html?'no-cache':'private, max-age=300');
    res.end(html?inject(await upstream.text()):Buffer.from(await upstream.arrayBuffer()));
  }catch{if(!res.headersSent)fail(502,'studio_unreachable');else res.end();}
}).listen(port,'127.0.0.1',()=>console.log(`Pupu Studio · ${local}${app}\nStop: Ctrl+C`));
