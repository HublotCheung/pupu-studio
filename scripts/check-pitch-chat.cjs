/* Hublot_Cheung · Optional acceptance harness. Install Playwright + Chrome or set PLAYWRIGHT_MODULE. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),{Midi}=require('@tonejs/midi');
const dest=process.env.PITCH_PROOF||fs.mkdtempSync(path.join(os.tmpdir(),'pupu-pitch-')),mode=process.argv[2]||'local';
fs.mkdirSync(dest,{recursive:true});
const file=n=>path.join(dest,n),url=process.env.STUDIO_URL||'http://127.0.0.1:4246/pupu-studio/';
const gold=[[43,.32,.27],[59,.73,.31],[58,1.14,.28],[58,1.47,.30],[74,1.89,.37],[62,2.38,.24],[85,2.79,.31],[67,3.24,.39],[54,3.81,.30]];
function wave(notes){
 const rate=44100,len=Math.ceil(4.37*rate),b=Buffer.alloc(44+4*len);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*4,40);
 for(const [n,at,d] of notes)for(let i=0;i<Math.floor(d*rate);i++){const t=i/rate,hz=440*2**((n-69)/12),p=2*Math.PI*hz*t,e=Math.min(1,t/.012,(d-t)/.018)*Math.exp(-1.2*t);
  const v=Math.round(32767*e*(.25*Math.sin(p)+.32*Math.sin(2*p)+.10*Math.sin(3*p)));const k=44+4*(Math.round(at*rate)+i);b.writeInt16LE(v,k);b.writeInt16LE(n===74?-v:v,k+2);}
 return b;
}
async function main(){
 const br=await chromium.launch({channel:'chrome'});let p;
 try{p=await br.newPage({locale:'en-US',viewport:{width:1450,height:960}});p.setDefaultTimeout(18000);
 const errors=[],access=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url))access.push(r.url());});
 p.on('requestfailed',r=>{if(!r.url().startsWith('blob:'))console.log('Request failed',new URL(r.url()).hostname,r.failure()?.errorText);});
 await p.addInitScript(()=>{localStorage.setItem('pupu.locale.v1','en');localStorage.setItem('pupu.provider.v1',JSON.stringify({provider:'openai',model:'test-unconfigured',apiKey:'',baseUrl:'https://example.org'}));});
 await p.goto(url+'#studio');const panel=p.locator('.ai-panel');await panel.locator('textarea.ai-input').waitFor();
 const upload=async(name,buf)=>{await panel.locator('input[type=file][multiple]').setInputFiles({name,mimeType:'audio/wav',buffer:buf});await panel.locator('.composer-tools button.btn-primary:enabled').waitFor();};
 const send=async(s)=>{await panel.locator('textarea.ai-input').fill(s);await panel.locator('textarea.ai-input').press('Enter');};
 const awaitReply=async(n)=>{await p.waitForFunction(n=>document.querySelectorAll('.ai-msg.assistant').length>=n,n,{timeout:125000});const msg=panel.locator('.ai-msg.assistant').nth(n-1);console.log('Reply',n,(await msg.locator('.ai-msg-content').innerText()).slice(0,600));return msg;};
 const download=async(receipt)=>{const event=p.waitForEvent('download');await receipt.getByRole('button',{name:'Download full MIDI',exact:true}).click();return fs.readFileSync(await(await event).path());};
 if(mode==='local'){
  const original=wave(gold);fs.writeFileSync(file('pitch-source.wav'),original);await upload('take-17.wav',original);await send('帮我把附件的音调复刻出来');const msg=await awaitReply(1);
  const rec=msg.locator('.reference-receipt');await rec.locator('summary').first().click();await rec.locator('tbody tr').first().waitFor();
  const midi=await download(rec);fs.writeFileSync(file('pitch-score.mid'),midi);const tracks=new Midi(midi).tracks;assert.equal(tracks.length,1);
  const notes=tracks[0].notes;assert.deepEqual(notes.map(n=>n.midi),gold.map(n=>n[0]));const onset=Math.max(...notes.map((n,i)=>Math.abs(n.time-gold[i][1]))),duration=Math.max(...notes.map((n,i)=>Math.abs(n.duration-gold[i][2])));
  assert.ok(onset<.04&&duration<.05,JSON.stringify({onset,duration}));const aud=rec.locator('audio');await aud.evaluate(a=>a.play());await p.waitForFunction(()=>document.querySelector('.reference-receipt audio').currentTime>.1);
  await p.evaluate(()=>{const create=URL.createObjectURL;window.scoreRenders=[];URL.createObjectURL=function(b){if(b.type==='audio/wav')window.scoreRenders.push(b);return create.call(URL,b);};});
  await rec.getByRole('button',{name:/B Score/}).click();await p.waitForFunction(()=>window.scoreRenders.length>0);const rendered=Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await window.scoreRenders[0].arrayBuffer()))));assert.notDeepEqual(rendered,original);
  let sum=0;for(let i=44;i+1<rendered.length;i+=8)sum+=Math.abs(rendered.readInt16LE(i));assert.ok(sum>rendered.length*3);fs.writeFileSync(file('pitch-render.wav'),rendered);
  const rate=rendered.readUInt32LE(24),stride=rendered.readUInt16LE(32);
  for(const [pitch,start,len] of gold){const samples=[];
    for(let k=Math.round((start+.035)*rate);k<Math.round((start+len-.025)*rate);k+=2)samples.push(rendered.readInt16LE(44+k*stride));
    const y=samples.map((v,i)=>v*(.5-.5*Math.cos(2*Math.PI*i/(samples.length-1))));let highest=0,loudest=-1;
    for(let n=34;n<100;n++){const c=2*Math.cos(4*Math.PI*440*2**((n-69)/12)/rate);let q=0,r=0;
      for(const v of y){const s=v+c*q-r;r=q;q=s;}const energy=q*q+r*r-c*q*r;if(energy>loudest){highest=n;loudest=energy;}}
    assert.equal(highest,pitch,'Independent frequency check on synthesized playback');}
  await rec.scrollIntoViewIfNeeded();await p.screenshot({path:file('pitch-desktop.png')});await send('给刚才的旋律配伴奏');await awaitReply(2);
  const proj=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pupu.project.v1')));await p.waitForFunction(()=>JSON.parse(localStorage.getItem('pupu.project.v1')||'{}').tracks?.[0]?.name==='Melody'&&JSON.parse(localStorage.getItem('pupu.project.v1')).tracks.length===4,null,{timeout:30000});assert.deepEqual((await proj()).tracks.map(t=>t.name),['Melody','Drums','Keys','Bass']);
  assert.deepEqual((await proj()).tracks[0].clips[0].notes.map(n=>n.pitch),gold.map(n=>n[0]));await p.reload();await panel.locator('.reference-receipt').first().locator('summary').first().click();const replay=await download(panel.locator('.reference-receipt').first());assert.deepEqual(replay,midi);
  const before=await proj();await upload('silence.wav',wave([]));await send('复刻旋律');const bad=await awaitReply(3);assert.ok((await bad.getAttribute('class')).includes('error'));assert.deepEqual(await proj(),before);
  assert.ok(access.every(s=>!s.includes('example.org')));console.log(JSON.stringify({pitches:notes.map(n=>n.midi),maxOnsetErrorMs:1000*onset,maxDurationErrorMs:1000*duration,renderBytes:rendered.length,midiBytes:midi.length}));
 }else if(mode==='performance'){
  if(!process.env.BENCH_WAV)throw Error('Set BENCH_WAV to a public acoustic performance WAV');await upload('performance.wav',fs.readFileSync(process.env.BENCH_WAV));await send('Transcribe the melody');
  const msg=await awaitReply(1),rec=msg.locator('.reference-receipt');await rec.locator('summary').first().click();const notes=new Midi(await download(rec)).tracks[0].notes.map(n=>[n.midi,n.time,n.duration]);fs.writeFileSync(file('performance-events.json'),JSON.stringify(notes));console.log('Exported',notes.length,'events for comparison with separate annotations');
 }else if(mode==='selection'){
  const baseline=await p.locator('.track-card').count(),second=gold.map(([n,a,l])=>[n+2,a,l]);
  await p.locator('.workspace input[type=file][accept="audio/*"]').setInputFiles({name:'Selected-take.wav',mimeType:'audio/wav',buffer:wave(gold)});
  await p.waitForFunction(n=>document.querySelectorAll('.track-card').length===n+1,baseline);await send('Turn this clip into MIDI');
  const m=await awaitReply(1);assert.match(await m.locator('.ai-msg-content').innerText(),/Selected-take/);assert.equal(await p.locator('.track-card').count(),baseline+2);
  const clips=m.locator('.reference-receipt');await clips.locator('summary').first().click();assert.deepEqual(new Midi(await download(clips)).tracks[0].notes.map(n=>n.midi),gold.map(n=>n[0]));
  await panel.locator('input[type=file][multiple]').setInputFiles([{name:'one.wav',mimeType:'audio/wav',buffer:wave(gold)},{name:'two.wav',mimeType:'audio/wav',buffer:wave(second)}]);
  await panel.locator('.composer-tools button.btn-primary:enabled').waitFor();await send('扒谱');assert.match(await (await awaitReply(2)).innerText(),/Choose one source/);
  assert.equal(await p.locator('.track-card').count(),baseline+2);await send('第 2 个');const m2=await awaitReply(3);assert.match(await m2.locator('.ai-msg-content').innerText(),/two.wav/);
  const chosen=m2.locator('.reference-receipt');await chosen.locator('summary').first().click();assert.deepEqual(new Midi(await download(chosen)).tracks[0].notes.map(n=>n.midi),second.map(n=>n[0]));console.log('Isolated selected clip; preserved original tracks; explicit second attachment matched its distinct score.');
 }else if(mode==='poly'){
  const chords=[[60,64,67],[62,65,69],[59,63,66]];
  const layers=chords[0].map((_,voice)=>wave(chords.map((p,i)=>[p[voice],.28+i*1.05,.82])));const buf=Buffer.from(layers[0]);for(let k=44;k+1<buf.length;k+=2)buf.writeInt16LE(Math.round(layers.reduce((s,b)=>s+b.readInt16LE(k),0)/3),k);
  await upload('ensemble.wav',buf);await send('复刻这段录音的完整编曲，保留所有声部');const msg=await awaitReply(1);assert.match(await msg.locator('.ai-msg-content').innerText(),/basic-pitch/);
  const rec=msg.locator('.reference-receipt');await rec.locator('summary').first().click();const notes=new Midi(await download(rec)).tracks.flatMap(t=>t.notes);
  const measured=chords.map((_,i)=>notes.filter(n=>n.time<.65+i*1.05&&n.time+n.duration>.55+i*1.05).map(n=>n.midi).sort());const recovered=chords.reduce((s,g,i)=>s+g.filter(n=>measured[i].includes(n)).length,0);
  console.log(JSON.stringify({chords,measured,recovered,totalEvents:notes.length}));assert.ok(recovered>=8&&recovered/notes.length>=.8);
 }else if(mode==='online'){
  await panel.locator('.audio-source-menu summary').click();await panel.getByLabel(/Find recordings/).fill('flute');await panel.getByRole('button',{name:'Search recordings',exact:true}).click();
  const results=await awaitReply(1),hit=results.locator('.online-hit').filter({hasText:'flute · A4.mp3'});await hit.getByRole('button').click();const msg=await awaitReply(2),rec=msg.locator('.reference-receipt');await rec.locator('summary').first().click();const recording=new Midi(await download(rec));assert.equal(recording.tracks.length,1);
  const notes=recording.tracks[0].notes,dominant=[...notes].sort((a,b)=>b.duration-a.duration)[0];assert.equal(dominant.midi,69);assert.ok(await rec.locator('audio').getAttribute('src'));console.log(JSON.stringify({catalogHits:await results.locator('.online-hit').count(),pitches:notes.map(n=>n.midi),url:access.find(x=>x.includes('/flute/A4.mp3'))}));
  await send('复刻这个音频的旋律 https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples/flute/C5.mp3');const next=await awaitReply(3);assert.ok((await next.locator('.ai-msg-content').innerText()).includes('C5'));
  const count=await p.locator('.track-card').count();await send('复刻旋律 https://example.org/');const bad=await awaitReply(4);assert.ok((await bad.getAttribute('class')).includes('error'));assert.equal(await p.locator('.track-card').count(),count);
 }else if(mode==='mobile'){
  await p.setViewportSize({width:390,height:844});
  if(!await panel.isVisible()){const toggle=p.getByRole('button',{name:/AI Producer|Toggle AI/i}).first();await toggle.click();}
  await upload('mobile.wav',wave(gold));await panel.getByRole('button',{name:/Transcribe the melody/}).click();const msg=await awaitReply(1);await msg.locator('.reference-receipt summary').first().click();await msg.getByRole('button',{name:'Download full MIDI'}).scrollIntoViewIfNeeded();
  const width=await p.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth}));assert.ok(width.page<=width.viewport+1,JSON.stringify(width));await p.screenshot({path:file('pitch-mobile.png')});console.log(width);
 }else throw Error('Unknown check');assert.deepEqual(errors,[]);
 }catch(e){if(p){console.error((await p.locator('body').innerText().catch(()=>'' )).slice(-3500));await p.screenshot({path:file('failure-'+mode+'.png')}).catch(()=>{});}throw e;}finally{await br.close();}
}main().catch(e=>{console.error(e);process.exitCode=1;});
