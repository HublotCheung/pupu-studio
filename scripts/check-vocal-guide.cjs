/* Hublot_Cheung · Real Chrome and real WASM. Set PLAYWRIGHT_MODULE if installed elsewhere. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dest=process.env.VOCAL_PROOF||fs.mkdtempSync(path.join(os.tmpdir(),'pupu-vocal-')),base=process.env.STUDIO_URL||'http://127.0.0.1:4246/pupu-studio/',mode=process.argv[2]||'desk';
fs.mkdirSync(dest,{recursive:true});
function frequency(wav,center){
 const sr=wav.readUInt32LE(24),begin=44+2*Math.round((center-.032)*sr),n=Math.round(.064*sr),corr=[0];let peak=0;
 for(let l=1;l<=sr/75;l++){let aa=0,bb=0,ab=0;for(let j=0;j<n;j+=2){const a=wav.readInt16LE(begin+2*j),b=wav.readInt16LE(begin+2*(j+l));aa+=a*a;bb+=b*b;ab+=a*b;}corr[l]=ab/Math.sqrt(aa*bb||1);if(l>sr/1000)peak=Math.max(peak,corr[l]);}
 for(let l=Math.ceil(sr/1000);l<corr.length-1;l++)if(corr[l]>=peak*.94&&corr[l]>=corr[l-1]&&corr[l]>corr[l+1]){const shift=(corr[l-1]-corr[l+1])/(2*(corr[l-1]+corr[l+1]-2*corr[l])||1);return 69+12*Math.log2(sr/(l+shift)/440);}
 throw Error('No voiced period in the test window');
}
async function files(p,player,stem){
 const wavReady=p.waitForEvent('download');await player.getByRole('link',{name:'WAV ↓'}).click();const w=await wavReady;await w.saveAs(path.join(dest,stem+'.wav'));
 const sheetReady=p.waitForEvent('download');await player.getByRole('button',{name:/Alignment TSV/}).click();await (await sheetReady).saveAs(path.join(dest,stem+'.tsv'));
 const midiReady=p.waitForEvent('download');await player.getByRole('button',{name:/Lyric MIDI/}).click();await (await midiReady).saveAs(path.join(dest,stem+'.mid'));
 const wav=fs.readFileSync(path.join(dest,stem+'.wav')),lines=fs.readFileSync(path.join(dest,stem+'.tsv'),'utf8').trim().split('\n').slice(1).map(s=>s.split('\t'));
 assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),24000);assert.equal(wav.readUInt16LE(22),1);
 const midi=require('midi-file').parseMidi(fs.readFileSync(path.join(dest,stem+'.mid')));let tick=0;const lyric=[],notes=[];
 for(const ev of midi.tracks[0]){tick+=ev.deltaTime;if(ev.type==='lyrics')lyric.push([tick,Buffer.from(ev.text,'latin1').toString('utf8')]);if(ev.type==='noteOn'&&ev.velocity)notes.push([tick,ev.noteNumber]);}
 assert.deepEqual(lyric.map(x=>x[1]),lines.map(x=>x[0]));assert.deepEqual(notes.map(x=>x[1]),lines.map(x=>+x[2]));assert.deepEqual(notes.map(x=>x[0]),lyric.map(x=>x[0]));
 return {wav,lines};
}
async function main(){const br=await chromium.launch({channel:'chrome'});let p;
 try{const ctx=await br.newContext({locale:'en-US',viewport:{width:1440,height:940}});p=await ctx.newPage();const posts=[],errors=[],wasm=[];
 ctx.on('request',r=>{if(r.method()==='POST')posts.push(r.url());if(r.url().includes('klatt_lf_synth')&&r.url().includes('.wasm'))wasm.push(r.url());});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{localStorage.setItem('pupu.locale.v1','en');localStorage.setItem('pupu.preferences.v1',JSON.stringify({autosaveIntervalSec:0}));localStorage.setItem('pupu.provider.v1',JSON.stringify({provider:'openai',model:'no-key',baseUrl:'https://example.org',apiKey:''}));});p.setDefaultTimeout(20000);
 if(mode==='desk'||mode==='mobile'){
  if(mode==='mobile')await p.setViewportSize({width:390,height:844});
  await p.goto(base+'#tools');await p.getByRole('button',{name:'Sing a melody',exact:true}).click();const ui=p.locator('.singing-desk');await ui.getByRole('button',{name:'Try the Tide example'}).click();
  const text=await ui.getByRole('textbox',{name:'Lyrics',exact:true}).inputValue();assert.equal(text.replace(/\s/g,''),'晚风掠过海面星光落在船边');assert.deepEqual(wasm,[]);
  const metrics=[];for(const [i,gold] of [[0,[62,66,65,69,67,64,62,62,65,67,64,62]],[1,[69,67,66,62,64,65,70,69,67,65,62,64]]]){
   await ui.getByLabel('Melody track').selectOption('example:'+i);await ui.getByRole('button',{name:'Render vocal guide'}).click();const player=ui.locator('.guide-player');await player.getByText(i?'Tide B · Vocal guide':'Tide A · Vocal guide',{exact:true}).waitFor();
   const {wav,lines}=await files(p,player,i?'tide-b':'tide-a');assert.deepEqual(lines.map(a=>+a[2]),gold);assert.equal(lines.map(a=>a[0]).join(''),text.replace(/\s/g,''));
   const cents=lines.map(a=>Math.round((frequency(wav,+a[4]+.5*(+a[5]))-(+a[2]))*100));metrics.push(cents);assert.ok(cents.every(c=>Math.abs(c)<50),JSON.stringify(cents));
   await player.locator('audio').evaluate(el=>el.play());await p.waitForFunction(()=>document.querySelector('.guide-player audio')?.currentTime>.2);await player.locator('audio').evaluate(a=>a.pause());
   if(mode==='mobile')break;
  }
  if(mode==='desk'){await ui.getByRole('button',{name:'Add as vocal track'}).click();await ui.getByRole('button',{name:'On the timeline'}).waitFor();
   await p.reload();await p.getByRole('button',{name:'Sing a melody',exact:true}).click();await ui.getByRole('button',{name:'On the timeline'}).waitFor();
   assert.equal(await ui.getByRole('textbox',{name:'Lyrics',exact:true}).inputValue(),text);
  }else{const w=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.ok(w[1]<=w[0]+1,JSON.stringify(w));}
  await ui.locator('.guide-player').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(dest,mode+'.png')});
  console.log(JSON.stringify({mode,notes:metrics.map(x=>x.length),cents:metrics,wasmRequests:wasm.length}));if(mode==='desk')fs.writeFileSync(path.join(dest,'measurements.json'),JSON.stringify({sampleRate:24000,maxAbsCents:Math.max(...metrics.flat().map(Math.abs)),cents:metrics},null,2));
 }else if(mode==='chat'){
  await p.goto(base+'#studio');const panel=p.locator('.ai-panel'),input=panel.locator('.ai-input');await input.waitFor();const count=await p.locator('.track-card').count();
  await panel.locator('input[type=file][multiple]').setInputFiles(path.join(process.cwd(),'public/examples/pitch-source.wav'));await panel.locator('.composer-tools button.btn-primary:enabled').waitFor();
  await input.fill('试唱这段录音，歌词：晚风海岸');await input.press('Enter');const msg=panel.locator('.ai-msg.assistant').first();await msg.waitFor({timeout:75000});
  console.log('Chat',await msg.locator('.ai-msg-content').innerText());const player=msg.locator('.guide-player');await player.waitFor();const {lines}=await files(p,player,'chat-recording');assert.deepEqual(lines.map(a=>+a[2]),[43,59,58,58]);assert.equal(lines.map(a=>a[0]).join(''),'晚风海岸');
  assert.equal(await p.locator('.track-card').count(),count);await player.getByRole('button',{name:'Add as vocal track'}).click();assert.equal(await p.locator('.track-card').count(),count+1);await p.locator('button[title="Undo"]').click();assert.equal(await p.locator('.track-card').count(),count);
  await p.reload();await panel.locator('.guide-player a[download]').first().waitFor();
  await panel.locator('input[type=file][multiple]').setInputFiles({name:'verse.lrc',mimeType:'text/plain',buffer:Buffer.from('[ti:Guide]\n[00:00.00]海岸')});await panel.locator('.composer-tools button.btn-primary:enabled').waitFor();
  await input.fill('试唱刚才转写的旋律');await input.press('Enter');const second=panel.locator('.ai-msg.assistant').nth(1).locator('.guide-player');const secondFile=await files(p,second,'chat-lyric-file');assert.deepEqual(secondFile.lines.map(n=>n[0]),['海','岸']);assert.deepEqual(secondFile.lines.map(n=>+n[2]),[43,59]);
  await panel.getByRole('button',{name:/Open vocal editor/}).first().click();const ui=p.locator('.singing-desk');await ui.waitFor();assert.equal(await ui.getByRole('textbox',{name:'Lyrics',exact:true}).inputValue(),'晚风海岸');
  console.log('Real uploaded recording transcribed, sung, downloaded, inserted, undone and restored after reload.');
 }else throw Error('Unknown check');
 assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);console.log('No cloud POST requests; no uncaught page errors.');
 }catch(e){if(p){console.log((await p.locator('body').innerText().catch(()=>'' )).slice(-2200));await p.screenshot({path:path.join(dest,'failure-'+mode+'.png')}).catch(()=>{});}throw e;}finally{await br.close();}
}main().catch(e=>{console.error(e);process.exitCode=1;});
