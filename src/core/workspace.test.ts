/* Hublot_Cheung */
import {afterEach,expect,it,vi} from 'vitest';
import {emptyDirectory,folderPath,newFolder,importCopy} from './projectLibrary';
import {createEmptyProject} from './templates';
import {post} from '../agent/wire';
const req={locale:'en' as const,system:'',messages:[],tools:[]};
afterEach(()=>vi.unstubAllGlobals());
it('keeps imports independent and folder names unique only within their parent',()=>{
  const p=createEmptyProject('mix'),copy=importCopy(p);expect(copy.id).not.toBe(p.id);expect(copy.name).toBe(p.name);
  const a=newFolder(emptyDirectory(),'','Album'),b=newFolder(a,a.folders[0].id,'Stems');
  expect(folderPath(b,b.folders[1].id)).toBe('/Album/Stems');expect(()=>newFolder(b,a.folders[0].id,'Stems')).toThrow();
  expect(newFolder(b,'','Stems').folders).toHaveLength(3);
});
it('sends only one request through the selected connector, preserving the actual upstream destination',async()=>{
  const fetcher=vi.fn(async()=>Response.json({ok:true}));vi.stubGlobal('fetch',fetcher);
  await post('https://api.openai.com/v1/chat/completions',{'content-type':'application/json'},{model:'m'},{...req,bridge:'/api/studio-link'});
  expect(fetcher).toHaveBeenCalledTimes(1);expect(fetcher).toHaveBeenCalledWith('/api/studio-link',expect.objectContaining({headers:expect.objectContaining({'x-pupu-target':'https://api.openai.com/v1/chat/completions'})}));
});
it('distinguishes a running connector with a failed upstream from a missing connector',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(Response.json({error:'bridge_upstream'},{status:502})).mockRejectedValueOnce(new TypeError('Failed to fetch')));
  const send=()=>post('http://localhost:11434/v1/chat/completions',{}, {},{...req,bridge:'/api/studio-link'});
  await expect(send()).rejects.toThrow('connector answered');await expect(send()).rejects.toThrow('No response from the connector');
});
it('rejects remote mixed content before sending and does not mistake user cancellation for a network error',async()=>{
  const fetcher=vi.fn().mockRejectedValue(new DOMException('Aborted','AbortError'));vi.stubGlobal('fetch',fetcher);
  vi.stubGlobal('location',new URL('https://hublotcheung.github.io/pupu-studio/'));
  await expect(post('http://studio.example/v1',{}, {},req)).rejects.toThrow('HTTPS');expect(fetcher).not.toHaveBeenCalled();
  const c=new AbortController();c.abort();await expect(post('https://studio.example/v1',{}, {},{...req,signal:c.signal})).rejects.toMatchObject({name:'AbortError'});
});
