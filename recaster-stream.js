// Incremental MP3 loading for Android WebView live streams. MSE avoids waiting
// for the end of an indefinite radio response before opening its demuxer.
class DMRecasterStream {
  constructor(audio, address, onFailure) {this.audio=audio;this.address=address;this.onFailure=onFailure;}
  start() {
    this.stop();
    const nativeAbort=typeof AbortController==='function';
    const controller=nativeAbort?new AbortController():(()=>{const signal=document.createDocumentFragment();signal.aborted=false;return {signal,abort(){if(!signal.aborted){signal.aborted=true;signal.dispatchEvent(new Event('abort'));}}};})();this.nativeAbort=nativeAbort;this.controller=controller;
    const media = new MediaSource();this.media=media;
    this.url=URL.createObjectURL(media);this.audio.src=this.url;
    media.addEventListener('sourceopen',()=>this.pump(media,controller).catch(error=>{
      if(!controller.signal.aborted)this.onFailure(error);
    }),{once:true});
  }
  stop() {
    if(this.controller)this.controller.abort();
    if(this.reader)this.reader.cancel().catch(()=>{});this.reader=null;
    if(this.url)URL.revokeObjectURL(this.url);
    this.url=null;this.controller=null;this.media=null;
  }
  change(buffer, action, signal) {
    return new Promise((resolve,reject)=>{
      const cleanup=()=>{buffer.removeEventListener('updateend',done);buffer.removeEventListener('error',fail);signal.removeEventListener('abort',abort);};
      const done=()=>{cleanup();resolve();};
      const fail=()=>{cleanup();reject(new Error('Buffer audio non disponibile'));};
      const abort=()=>{cleanup();reject(new DOMException('Interrotto','AbortError'));};
      if(signal.aborted){abort();return;}
      buffer.addEventListener('updateend',done,{once:true});buffer.addEventListener('error',fail,{once:true});signal.addEventListener('abort',abort,{once:true});
      try{action();}catch(error){cleanup();reject(error);}
    });
  }
  async pump(media,controller) {
    const signal=controller.signal;
    const options={cache:'no-store'};if(this.nativeAbort)options.signal=signal;
    const response=await fetch(this.address,options);
    if(!response.ok||!response.body)throw new Error('DM Recaster Pro non disponibile');
    if(signal.aborted){await response.body.cancel().catch(()=>{});return;}
    const reader=response.body.getReader();this.reader=reader;
    let prefix=new Uint8Array(0),skip=0,header=false;
    try {
      const buffer=media.addSourceBuffer('audio/mpeg');buffer.mode='sequence';media.duration=Infinity;
      while(!signal.aborted) {
        const {value,done}=await reader.read();if(done)break;
        let chunk=value;
        if(!header) {
          const joined=new Uint8Array(prefix.length+chunk.length);joined.set(prefix);joined.set(chunk,prefix.length);
          if(joined.length<10){prefix=joined;continue;}
          if(joined[0]===73&&joined[1]===68&&joined[2]===51) {
            skip=10+((joined[6]&127)<<21)+((joined[7]&127)<<14)+((joined[8]&127)<<7)+(joined[9]&127);
            if(skip>8*1024*1024)throw new Error('Intestazione audio troppo grande');
          }
          chunk=joined;prefix=new Uint8Array(0);header=true;
        }
        if(skip){const count=Math.min(skip,chunk.length);skip-=count;chunk=chunk.subarray(count);}
        if(!chunk.length)continue;
        if(this.audio.currentTime>40&&buffer.buffered.length&&buffer.buffered.start(0)<this.audio.currentTime-35)
          await this.change(buffer,()=>buffer.remove(0,this.audio.currentTime-30),signal);
        await this.change(buffer,()=>buffer.appendBuffer(chunk),signal);
      }
      if(!signal.aborted&&media.readyState==='open')media.endOfStream();
    } finally {await reader.cancel().catch(()=>{});if(this.reader===reader)this.reader=null;}
  }
}
window.DMRecasterStream=DMRecasterStream;
