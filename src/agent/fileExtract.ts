/* Hublot_Cheung */
export async function pdfPage(blob:Blob,pageNumber=1){
  const {getDocument,PDFDataRangeTransport,GlobalWorkerOptions}=await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const range=new PDFDataRangeTransport(blob.size,new Uint8Array(await blob.slice(0,65536).arrayBuffer()),true);
  let stopped=false;
  const task=getDocument({range,disableAutoFetch:true,disableStream:true,useSystemFonts:false});
  range.requestDataRange=(a,b)=>{void blob.slice(a,b).arrayBuffer().then(bytes=>{if(!stopped)range.onDataRange(a,new Uint8Array(bytes));}).catch(()=>{void task.destroy();});};
  const timer=setTimeout(()=>void task.destroy(),20000);
  try{const pdf=await task.promise;const page=await pdf.getPage(pageNumber);
    const content=await page.getTextContent();return `Page ${pageNumber}/${pdf.numPages}\n${content.items.map(x=>'str' in x?x.str:'').join(' ').slice(0,16000)}`;
  }finally{stopped=true;clearTimeout(timer);await task.destroy();}
}
// 只解码指定时间窗；既不扫描整轨长度，也不创建与原文件等大的 AudioBuffer。
export async function audioExcerpt(blob:Blob,seconds=0){
  const {Input,BlobSource,AudioBufferSink,MP3,WAVE,OGG,FLAC,WEBM,MP4}=await import('mediabunny');
  const input=new Input({source:new BlobSource(blob),formats:[MP3,WAVE,OGG,FLAC,WEBM,MP4]});
  try{
    const track=await input.getPrimaryAudioTrack();if(!track)throw Error();
    const start=await track.getFirstTimestamp()+seconds,rate=22050,pcm=new Float32Array(rate*6);
    let end=0,sum=0,peak=0;
    for await(const {buffer,timestamp} of new AudioBufferSink(track).buffers(start,start+6)){
      const source=buffer.getChannelData(0),base=Math.round((timestamp-start)*rate),size=Math.round(buffer.duration*rate);
      for(let i=Math.max(0,-base);i<size&&base+i<pcm.length;i++){
        const v=source[Math.min(source.length-1,Math.floor(i*buffer.sampleRate/rate))];pcm[base+i]=v;sum+=v*v;peak=Math.max(peak,Math.abs(v));
      }
      end=Math.max(end,Math.min(pcm.length,base+size));if(end===pcm.length)break;
    }
    if(!end)throw Error();const audio=new AudioBuffer({length:end,numberOfChannels:1,sampleRate:rate});audio.copyToChannel(pcm.subarray(0,end),0);
    return {audio,info:`Audio excerpt at ${seconds}s, ${(end/rate).toFixed(2)}s, RMS ${Math.sqrt(sum/end).toFixed(4)}, peak ${peak.toFixed(4)}.`};
  }finally{input.dispose();}
}
export async function packedSkill(file:Blob){
  const {ZipReader,BlobReader}=await import('@zip.js/zip.js');
  const reader=new ZipReader(new BlobReader(file));let text:string|undefined;
  try{for await(const entry of reader.getEntriesGenerator()){
    if(entry.directory||entry.filename.split('/').includes('..')||!/(?:^|\/)SKILL\.md$/i.test(entry.filename))continue;
    if(text!==undefined||!entry.uncompressedSize||entry.uncompressedSize>256_000)throw Error('chat.badSkill');
    const parts:Uint8Array<ArrayBuffer>[]=[];let bytes=0;
    await entry.getData(new WritableStream<Uint8Array>({write(part){bytes+=part.length;if(bytes>256000)throw Error('chat.badSkill');parts.push(new Uint8Array(part));}}));
    text=await new Blob(parts).text();
  }}finally{await reader.close();}if(!text)throw Error('chat.badSkill');return text;
}
export async function wavInfo(file:Blob,offsetSeconds=0){
  const view=new DataView(await file.slice(0,65536).arrayBuffer());
  const tag=(i:number)=>String.fromCharCode(...new Uint8Array(view.buffer,i,4));
  if(view.byteLength<44||!['RIFF','RF64'].includes(tag(0))||tag(8)!=='WAVE')return null;
  let rate=0,align=0,channels=0,format=0,bits=0;
  for(let i=12;i+8<=view.byteLength;){
    const size=view.getUint32(i+4,true),data=i+8;
    if(tag(i)==='fmt '&&size>=16&&data+16<=view.byteLength){
      format=view.getUint16(data,true);channels=view.getUint16(data+2,true);rate=view.getUint32(data+4,true);
      align=view.getUint16(data+12,true);bits=view.getUint16(data+14,true);
    }
    if(tag(i)==='data'&&rate&&align){
      const bytes=Math.min(file.size-data,size),duration=bytes/(rate*align);
      let info=`WAV: ${rate} Hz; ${channels} channels; ${bits} bit; ${duration.toFixed(2)} s.`;
      if(format===1&&bits===16){
        const at=data+Math.floor(Math.min(duration,offsetSeconds)*rate)*align;
        const v=new DataView(await file.slice(at,Math.min(data+bytes,at+rate*align,at+1048576)).arrayBuffer());let sum=0,peak=0,n=0;
        for(let j=0;j+2<=v.byteLength;j+=2){const x=v.getInt16(j,true)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));n++;}
        if(n)info+=` At ${offsetSeconds}s, measured RMS ${Math.sqrt(sum/n).toFixed(4)}, peak ${peak.toFixed(4)} (linear amplitude).`;
      }return info;
    }i=data+size+(size%2);
  }return null;
}
