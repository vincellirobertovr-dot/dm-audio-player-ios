/* Real audio analysis shared by local playback and DM Recaster Pro streaming. */
class DMAudioVisualizer {
  static legacyAndroid = /Android[ ]+(?:8|9|10)(?:[^0-9]|$)/i.test(navigator.userAgent);
  static pixelRatio(){return Math.min(window.devicePixelRatio||1,DMAudioVisualizer.legacyAndroid?1.5:2);}
  static modes = [
    ['cover', 'Copertina'], ['analog', 'Spettro analogico'], ['digital', 'Spettro digitale'],
    ['waveform', 'Forma d’onda'], ['spatial', 'Spaziale stereo'],
    ['led', 'VU meter LED classico'], ['nexus', 'VU meter blu e verde Nexus'],
  ];
  constructor(audio, panel, canvas, label) {
    this.audio = audio; this.panel = panel; this.canvas = canvas; this.label = label;
    this.ctx = canvas.getContext('2d'); this.mode = 0; this.raf = 0; this.lastFrame = 0;
    this.levels = [0, 0]; this.peaks = [0, 0]; this.peakUntil = [0, 0];
    this.samples = [new Float32Array(2048), new Float32Array(2048)];
    this.frequency = new Uint8Array(1024);
    this.liquidBass=0;this.liquidFrequency=new Uint8Array(1024);
    this.peakValues=new Float32Array(40);this.spectrumHoldUntil=new Float64Array(40);this.spectrumFall=new Float32Array(40);
    this.peakHoldL=0;this.peakHoldR=0;this.stereoHoldUntil=[0,0];this.stereoFall=[0,0];this.peakFrameAt=0;this.peakDelta=0;
    this.coverImage=panel.querySelector('img');this.coverPulse=0;
    this.reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    this.manuallySuspended=false;
    if(DMAudioVisualizer.legacyAndroid)document.documentElement.classList.add('legacy-android-visuals');
    try {const saved = localStorage.getItem('dm-visual-mode');
      const selected = DMAudioVisualizer.modes.findIndex(([id]) => id === saved);
      if (selected >= 0) this.mode = selected;
    } catch {}
    panel.addEventListener('click', () => this.next());
    panel.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); this.next();}
    });
    for (const event of ['playing', 'pause', 'ended', 'emptied', 'waiting']) {
      audio.addEventListener(event, () => {if(audio.paused||audio.ended)this.suspendProcessing();this.refresh();});
    }
    const wake=()=>{if(document.hidden){if(audio.paused)this.suspendProcessing();this.refresh();return;}if(!audio.paused)this.prepare().then(()=>this.refresh()).catch(()=>{});else this.refresh();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stopLiveAnalysis();});document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);window.addEventListener('pageshow',wake);window.addEventListener('dm:app-resumed',wake);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(panel);
    this.updateMode();
  }
  allowPlayback(){this.outputBlocked=false;}
  silenceOutput(){this.stopLiveAnalysis();this.outputBlocked=true;this.manuallySuspended=true;cancelAnimationFrame(this.raf);this.raf=0;if(this.context){if(this.masterGain){this.masterGain.gain.cancelScheduledValues(this.context.currentTime);this.masterGain.gain.setValueAtTime(0,this.context.currentTime);}this.context.suspend().catch(()=>{});}}
  async prepare() {
    if(document.hidden||this.outputBlocked)return;
    this.manuallySuspended=false;
    // Called from the user's Play gesture, once per audio element.
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) {this.unavailable = true; this.updateMode(); return;}
    if (!this.context) {
      // Music playback needs headroom against scheduling jitter (especially
      // with Android WebView and Bluetooth), rather than interactive latency.
      this.context = new Audio({latencyHint: 'playback'});
      this.context.addEventListener('statechange', () => {
        if (!this.outputBlocked&&!this.manuallySuspended&&!this.audio.paused && !this.audio.ended &&
            ['suspended', 'interrupted'].includes(this.context.state)) {
          this.context.resume().catch(() => {});
        }
        this.refresh();
      });
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = .75;
      this.analyser.minDecibels = -85; this.analyser.maxDecibels = -15;
      const gain = this.context.createGain();
      this.masterGain=gain;gain.gain.setValueAtTime(.85,this.context.currentTime);
      gain.channelCount = 2; gain.channelCountMode = 'explicit';
      this.source = this.context.createMediaElementSource(this.audio);
      // Exactly one audible route. The splitter only observes the stereo signal.
      this.source.connect(gain);
      gain.connect(this.analyser); this.analyser.connect(this.context.destination);
      const splitter = this.context.createChannelSplitter(2); gain.connect(splitter);
      this.channels = [0, 1].map(channel => {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        splitter.connect(analyser, channel); return analyser;
      });
    }
    if (['suspended', 'interrupted'].includes(this.context.state)) await this.context.resume();
    if(this.outputBlocked){this.silenceOutput();return;}
    if(this.masterGain)this.masterGain.gain.setValueAtTime(.85,this.context.currentTime);
    this.refresh();
  }
  syncPlaybackFrame(){
    if(this.nativeState){this.refresh();return;}
    if(this.outputBlocked||document.hidden||this.audio.paused||this.audio.ended)return;
    this.manuallySuspended=false;
    if(!this.context||['suspended','interrupted'].includes(this.context.state))this.prepare().then(()=>this.refresh()).catch(()=>{});
    else this.refresh();
  }
  stopLiveAnalysis(){if(this.liveReader)this.liveReader.stop();this.zeroSpectrumSince=0;}
  suspendProcessing(){this.stopLiveAnalysis();if(!this.audio.paused&&!this.audio.ended)return;this.manuallySuspended=true;cancelAnimationFrame(this.raf);this.raf=0;if(this.context&&this.context.state==='running')this.context.suspend().catch(()=>{});}
  next() {this.mode = (this.mode + 1) % DMAudioVisualizer.modes.length;
    try {localStorage.setItem('dm-visual-mode', DMAudioVisualizer.modes[this.mode][0]);} catch {}
    this.updateMode();
  }
  updateMode() {
    const [id, name] = DMAudioVisualizer.modes[this.mode];
    const next = DMAudioVisualizer.modes[(this.mode + 1) % DMAudioVisualizer.modes.length][1];
    this.panel.dataset.visual = id; this.canvas.hidden = false;
    if(id!=='cover'){this.coverImage.style.transform='scale(1)';this.panel.style.boxShadow='';}
    this.label.textContent = name + (this.unavailable && id !== 'cover' ? ' · non disponibile' : '');
    this.panel.setAttribute('aria-label', name + '. Tocca per passare a ' + next);
    this.panel.title = name + ' · Tocca per cambiare visualizzazione';
    this.refresh();
  }
  resize() {
    if(document.hidden){this.resizePending=true;cancelAnimationFrame(this.raf);this.raf=0;return;}
    this.resizePending=false;
    const size=Math.max(1,this.panel.clientWidth),dpr=DMAudioVisualizer.pixelRatio(),pixels=Math.max(1,Math.round(size*dpr));
    const changed=this.canvas.width!==pixels||this.canvas.height!==pixels||this.renderDpr!==dpr;
    this.size=size;
    if(changed){
      if(this.canvas.width!==pixels)this.canvas.width=pixels;
      if(this.canvas.height!==pixels)this.canvas.height=pixels;
      this.ctx.setTransform(dpr,0,0,dpr,0,0);this.renderDpr=dpr;this.coverGradient=null;
    }
    if(changed||!this.raf)this.refresh();
  }
  get active() {if(this.nativeState)return !!this.nativeState.playing;return !!this.context && this.context.state === 'running' &&
    !this.audio.paused && !this.audio.ended && this.audio.readyState >= 3;}
  refresh() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (document.hidden || this.panel.hidden) return;
    if(this.resizePending){this.resize();return;}
    if (!this.active) {
      this.samples.forEach(s => s.fill(0)); this.frequency.fill(0);
      this.levels.fill(0); this.peaks.fill(0); this.peakUntil.fill(0);
    }
    this.draw(performance.now());
    if (this.active||this.hasPeakTail()) this.raf = requestAnimationFrame(t => this.frame(t));
  }
  frame(now) {
    this.raf = 0;
    if (document.hidden || this.panel.hidden || (!this.active&&!this.hasPeakTail())) {this.refresh(); return;}
    const fps=[0,2,3].includes(this.mode)?60:30;
    if (now - this.lastFrame >= 1000 / fps - 1) {this.draw(now); this.lastFrame = now;}
    this.raf = requestAnimationFrame(t => this.frame(t));
  }
  setNativePlayback(state){
    this.nativeState=state||null;
    if(state){const frame=state.visualizer;if(frame&&frame.status==='capturing'&&Date.now()-frame.capturedAt<800){
      if(frame.sequence!==this.nativeSequence){this.nativeSequence=frame.sequence;
        try{const frequency=atob(frame.frequency||''),wave=atob(frame.waveform||'');for(let i=0;i<this.frequency.length;i++)this.frequency[i]=frequency.length?frequency.charCodeAt(Math.min(frequency.length-1,Math.floor(i*frequency.length/this.frequency.length))):0;
          for(let i=0;i<this.samples[0].length;i++){const value=wave.length?(wave.charCodeAt(Math.min(wave.length-1,Math.floor(i*wave.length/this.samples[0].length)))-128)/128:0;this.samples[0][i]=value;this.samples[1][i]=value;}
        }catch(error){this.frequency.fill(0);this.samples.forEach(values=>values.fill(0));}
      }
    }else{this.frequency.fill(0);this.samples.forEach(values=>values.fill(0));}}
    this.refresh();
  }
  analyse(now) {
    if (document.hidden || !this.active) return;
    this.lastAnalysisAt=now;
    if(this.nativeState){
      const frame=this.nativeState.visualizer,valid=frame?.status==='capturing'&&Date.now()-frame.capturedAt<800,target=valid?Math.max(0,Math.min(1,(frame.rmsDb+60)/60)):0,peak=valid?Math.max(0,Math.min(1,(frame.peakDb+60)/60)):0;
      if(!valid){this.frequency.fill(0);this.samples.forEach(values=>values.fill(0));}
      for(let i=0;i<2;i++){this.levels[i]+=(target-this.levels[i])*(target>this.levels[i]?.65:.16);if(peak>=this.peaks[i]){this.peaks[i]=peak;this.peakUntil[i]=now+800;}else if(now>this.peakUntil[i])this.peaks[i]=Math.max(peak,this.peaks[i]-.015);}
      this.panel.dataset.analysis=valid?'native-mono':frame?.status||'native-pending';return;
    }
    this.analyser.getByteFrequencyData(this.frequency);
    const ios=window.Capacitor?.getPlatform?.()==='ios'||document.documentElement.dataset.platform==='ios',live=document.body.classList.contains('streaming')&&!document.body.classList.contains('explore-theme')&&!document.body.classList.contains('show-compilations');
    const silent=!this.frequency.some(value=>value>0);
    if(ios&&live&&silent&&!this.audio.paused){
      if(!this.zeroSpectrumSince)this.zeroSpectrumSince=now;
      if(now-this.zeroSpectrumSince>800&&this.liveAnalysisUrl&&window.webkit?.messageHandlers?.dmLiveReader){
        if(!this.liveReader)this.liveReader=new DMIOSLiveAnalysisReader(this.context);
        if(!this.liveReader.id&&(!this.lastReaderAttempt||now-this.lastReaderAttempt>15000)){this.lastReaderAttempt=now;this.liveReader.start(this.liveAnalysisUrl);}
      }
    }else{this.zeroSpectrumSince=0;if(this.liveReader?.id)this.stopLiveAnalysis();}
    const reading=!!(ios&&live&&silent&&this.liveReader?.ready);
    if(reading)this.liveReader.main.getByteFrequencyData(this.frequency);
    this.panel.dataset.analysis=reading?'native-mp3-samples':'audio';
    if(!reading&&this.liveReader?.failed)this.panel.dataset.analysis='unavailable';
    const channels=reading?this.liveReader.channels:this.channels;
    channels.forEach((a, i) => {
      a.getFloatTimeDomainData(this.samples[i]);
      let sum = 0, peak = 0;
      for (const sample of this.samples[i]) {sum += sample * sample; peak = Math.max(peak, Math.abs(sample));}
      const rms = Math.sqrt(sum / this.samples[i].length);
      const level = Math.max(0, Math.min(1, (20 * Math.log10(Math.max(rms, .000001)) + 60) / 60));
      this.levels[i] += (level - this.levels[i]) * (level > this.levels[i] ? .65 : .16);
      const peakLevel = Math.max(0, Math.min(1, (20 * Math.log10(Math.max(peak, .000001)) + 60) / 60));
      if (peakLevel >= this.peaks[i]) {this.peaks[i] = peakLevel; this.peakUntil[i] = now + 800;}
      else if (now > this.peakUntil[i]) this.peaks[i] = Math.max(peakLevel, this.peaks[i] - .015);
    });
  }
  liquidEnergy(now){
    if(document.hidden||!this.active){this.liquidBass=0;return 0;}
    // Observe the existing audio path only; the seekbar never creates a source.
    if(this.nativeState)this.liquidFrequency.set(this.frequency);else{const analyser=this.panel.dataset.analysis==='native-mp3-samples'&&this.liveReader?.ready?this.liveReader.main:this.analyser;analyser.getByteFrequencyData(this.liquidFrequency);}
    let bass=0;const count=Math.min(15,this.liquidFrequency.length);
    for(let i=0;i<count;i++)bass+=this.liquidFrequency[i];
    const target=Math.max(0,Math.min(1,bass/(count*255)));
    this.liquidBass+=(target-this.liquidBass)*(target>this.liquidBass?.35:.12);
    return this.liquidBass;
  }
  text(text, x, y, color = '#8399b2', size = 10, align = 'left') {
    const c = this.ctx; c.font = `${size}px "Segoe UI",sans-serif`; c.textAlign = align;
    c.fillStyle = this.ink(color); c.fillText(text, x, y);
  }
  ink(color){return this.clubTheme?({'#38acff':'#b84dff','#54de99':'#ff4ecd','#72c9e8':'#d69dff','#ffba59':'#ff89de','#ff6969':'#ff4ecd'}[color]||color):color;}
  line(points, color, width = 1) {
    const c = this.ctx; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = this.ink(color); c.lineWidth = width; c.stroke();
  }
  background() {
    const c = this.ctx, s = this.size || 320;
    c.clearRect(0, 0, s, s);
    c.fillStyle = this.clubTheme?'rgba(22, 8, 35, 0.22)':'rgba(10, 18, 32, 0.22)'; c.fillRect(0, 0, s, s);
    c.strokeStyle = '#29425a44'; c.lineWidth = .5;
    for (let n = 1; n < 8; n++) {const p = s * n / 8;
      this.line([[p, s * .14], [p, s * .86]], '#29425a44', .5);
      this.line([[s * .08, p], [s * .92, p]], '#29425a44', .5);}
  }
  hasPeakTail(){return (this.mode===2&&this.peakValues.some(value=>value>.001))||([1,5,6].includes(this.mode)&&Math.max(this.peakHoldL,this.peakHoldR)>.001);}
  updatePeakHold(now){
    this.peakDelta=this.peakFrameAt?Math.min(.1,Math.max(0,(now-this.peakFrameAt)/1000)):1/60;this.peakFrameAt=now;
    for(let i=0;i<2;i++){
      const key=i?'peakHoldR':'peakHoldL',target=this.active?this.levels[i]:0;
      if(target>0&&target>=this[key]){this[key]=target;this.stereoHoldUntil[i]=now+400;this.stereoFall[i]=0;}
      else if(!this.active||now>this.stereoHoldUntil[i]){this.stereoFall[i]+=this.peakDelta*1.5;this[key]=Math.max(target,this[key]-this.stereoFall[i]*this.peakDelta);}
    }
  }
  draw(now) {
    if (document.hidden || !this.size) return;
    this.clubTheme=document.body.classList.contains('explore-theme');
    this.analyse(now);this.updatePeakHold(now);
    const id = DMAudioVisualizer.modes[this.mode][0];
    if(id==='cover'){this.coverSpectrum();return;}
    this.background();
    if (id === 'analog') this.analog();
    if (id === 'digital') this.digital();
    if (id === 'waveform') this.waveform();
    if (id === 'spatial') this.spatial();
    if (id === 'led' || id === 'nexus') this.meters(id === 'nexus');
    this.text(this.liveReader?.failed?'ANALISI AUDIO NON DISPONIBILE':this.active ? 'L / R · AUDIO LIVE' : 'IN ATTESA DI AUDIO', this.size / 2,
      this.size * .88, '#6d839d', 9, 'center');
  }
  coverSpectrum() {
    const c=this.ctx,s=this.size;c.clearRect(0,0,s,s);
    let bass=0;const rate=this.nativeState?.visualizer?.sampleRate||this.context?.sampleRate||44100;
    const first=Math.max(1,Math.floor(40*2048/rate)),last=Math.max(first+1,Math.ceil(180*2048/rate));
    for(let i=first;i<=last;i++)bass+=this.frequency[i]||0;
    bass=this.active?bass/((last-first+1)*255):0;
    this.coverPulse+=(bass-this.coverPulse)*(bass>this.coverPulse ? .65 : .18);
    if(!this.active)this.coverPulse=0;
    this.panel.style.setProperty('--beat',this.reduceMotion.matches?0:this.coverPulse);
    this.panel.style.boxShadow='none';
    this.coverImage.style.transform='scale('+(this.reduceMotion.matches?1:1+this.coverPulse*.12)+')';
    const live=document.body.classList.contains('streaming')&&!document.body.classList.contains('explore-theme')&&!document.body.classList.contains('show-compilations');
    if(!this.active)this.liveCoverPeaks=null;
    if(!this.active)return;
    const count=48,width=s*.80/count,bottom=s*.90,height=s*.20;
    const now=performance.now();
    if(!this.liveCoverPeaks)this.liveCoverPeaks={values:new Float32Array(count),until:new Float64Array(count),fall:new Float32Array(count),last:now};
    const peaks=this.liveCoverPeaks,delta=peaks?Math.max(0,Math.min(.1,(now-peaks.last)/1000)):0;
    if(peaks)peaks.last=now;
    const gradientKey=(live?'live':this.clubTheme?'club':'local')+':'+s;
    if(!this.coverGradient||this.coverGradientKey!==gradientKey){
      const fill=c.createLinearGradient(0,bottom,0,bottom-height);
      if(live){fill.addColorStop(0,'#0b5e36');fill.addColorStop(.55,'#19e68c');fill.addColorStop(1,'#8cffca');}
      else{fill.addColorStop(0,this.ink('#38acff'));fill.addColorStop(1,this.ink('#54de99'));}
      this.coverGradient=fill;this.coverGradientKey=gradientKey;
    }
    if(!this.coverBands)this.coverBands=Array.from({length:count},(_,i)=>[Math.max(1,Math.floor(Math.pow(1023,i/count))),Math.max(2,Math.floor(Math.pow(1023,(i+1)/count)))]);
    const gradient=this.coverGradient;
    for(let i=0;i<count;i++){
      const lo=this.coverBands[i][0],hi=Math.max(lo+1,this.coverBands[i][1]);
      let value=0;for(let bin=lo;bin<hi;bin++)value=Math.max(value,this.frequency[bin]||0);
      const level=value/255,h=level*height,x=s*.10+i*width,barWidth=Math.max(1,width-2);
      c.fillStyle=gradient;c.globalAlpha=.28;c.fillRect(x-1,bottom-h-1,barWidth+2,h+2);
      c.globalAlpha=1;c.fillRect(x,bottom-h,barWidth,h);
      if(peaks){
        if(level>0&&level>=peaks.values[i]){peaks.values[i]=level;peaks.until[i]=now+320;peaks.fall[i]=0;}
        else if(now>peaks.until[i]){peaks.fall[i]+=delta*1.6;peaks.values[i]=Math.max(level,peaks.values[i]-delta*peaks.fall[i]);}
        if(peaks.values[i]>.001){const y=bottom-Math.max(level,peaks.values[i])*height-6;c.save();c.globalAlpha=1;c.fillStyle='#ffffff';c.shadowBlur=8;c.shadowColor='rgba(255,255,255,0.85)';c.fillRect(x,y,barWidth,3);c.restore();}
      }
    }
    c.globalAlpha=1;
  }
  analog() {
    const s = this.size, c = this.ctx;
    // Display calibration only: leave the audible gain and every other meter unchanged.
    const calibrate=value=>Math.max(0,Math.min(1,value<=.95?value*.88:.836+.164*Math.pow((value-.95)/.05,2)));
    [0, 1].forEach(channel => {
      const x = s * (.26 + channel * .48), y = s * .57, r = s * .205;
      const angle = value => Math.PI * (1.15 + value * .70);
      // Warm backlights are painted first, beneath scale markings and needles.
      const lightY=y-r*.35,lightRadius=r*1.4;
      const glow=c.createRadialGradient(x,lightY,0,x,lightY,lightRadius);
      glow.addColorStop(0,this.clubTheme?'rgba(255,139,234,.42)':'rgba(255,223,164,.42)');
      glow.addColorStop(.35,this.clubTheme?'rgba(218,77,255,.30)':'rgba(255,192,103,.30)');
      glow.addColorStop(.72,this.clubTheme?'rgba(184,77,255,.16)':'rgba(235,143,54,.16)');
      glow.addColorStop(1,this.clubTheme?'rgba(184,77,255,0)':'rgba(235,143,54,0)');
      c.save();c.fillStyle=glow;c.beginPath();c.arc(x,lightY,lightRadius,0,Math.PI*2);c.fill();c.restore();
      c.beginPath(); c.arc(x, y, r, angle(0), angle(1)); c.strokeStyle = '#526b82'; c.lineWidth = 2; c.stroke();
      for (let i = 0; i <= 12; i++) {
        const a = angle(i / 12), color = i >= 10 ? '#ff6969' : i >= 8 ? '#ffba59' : '#72c9e8';
        this.line([[x + Math.cos(a) * r, y + Math.sin(a) * r],
          [x + Math.cos(a) * (r - s * .025), y + Math.sin(a) * (r - s * .025)]], color, 1.5);
        if (i % 3 === 0) this.text(String(-60 + i * 5), x + Math.cos(a) * (r + s * .035),
          y + Math.sin(a) * (r + s * .035), color, 8, 'center');
      }
      const memory=calibrate(channel?this.peakHoldR:this.peakHoldL);
      if(memory>.001){const peakAngle=angle(memory),color=memory>.9?'#ff6655':'#ffd181',px=x+Math.cos(peakAngle)*r,py=y+Math.sin(peakAngle)*r;c.save();c.fillStyle=color;c.shadowColor=color;c.shadowBlur=8;c.beginPath();c.arc(px,py,2.5,0,Math.PI*2);c.fill();c.restore();}
      const a = angle(calibrate(this.levels[channel]));
      this.line([[x, y], [x + Math.cos(a) * r * .93, y + Math.sin(a) * r * .93]], '#f6dfb4', 2);
      c.beginPath(); c.arc(x, y, s * .014, 0, Math.PI * 2); c.fillStyle = '#dbbd81'; c.fill();
      this.text(channel ? 'R · VU' : 'L · VU', x, y + s * .045, '#d4c3a2', 10, 'center');
    });
  }
  digital() {
    const s = this.size, c = this.ctx, count = 40, x = s * .09, width = s * .82 / count;
    const bottom = s * .74, height = s * .49;
    const gradient = c.createLinearGradient(0, bottom, 0, bottom - height);
    gradient.addColorStop(0, this.ink('#38acff')); gradient.addColorStop(.65, this.ink('#54de99')); gradient.addColorStop(1, this.clubTheme?'#ffe0f8':'#c5fff0');
    for (let i = 0; i < count; i++) {
      const low = Math.max(1, Math.floor(Math.pow(1023, i / count)));
      const high = Math.max(low + 1, Math.floor(Math.pow(1023, (i + 1) / count)));
      let value = 0; for (let bin = low; bin < high; bin++) value = Math.max(value, this.frequency[bin] || 0);
      const h = value / 255 * height;
      c.fillStyle = '#1c3547'; c.fillRect(x + i * width, bottom - height, width - 2, height);
      c.fillStyle = gradient; c.fillRect(x + i * width, bottom - h, width - 2, h);
      const level=value/255,now=this.peakFrameAt;
      if(level>0&&level>=this.peakValues[i]){this.peakValues[i]=level;this.spectrumHoldUntil[i]=now+300;this.spectrumFall[i]=0;}
      else if(!this.active||now>this.spectrumHoldUntil[i]){this.spectrumFall[i]+=this.peakDelta*1.8;this.peakValues[i]=Math.max(level,this.peakValues[i]-this.spectrumFall[i]*this.peakDelta);}
      if(this.peakValues[i]>.001){const y=bottom-this.peakValues[i]*height,color=this.peakValues[i]>.92?'#ffae79':'#e3fcff';c.save();c.fillStyle=color;c.globalAlpha=.28;c.fillRect(x+i*width-1,y-2,width,5);c.globalAlpha=1;c.fillRect(x+i*width,y-1,width-2,2.5);c.restore();}
    }
    ['20 Hz', '100', '1k', '10k', '20k'].forEach((t, i) => this.text(t, x + s * .82 * i / 4, s * .79, '#72869d', 9, i === 4 ? 'right' : 'left'));
  }
  waveform() {
    const s = this.size;
    this.samples.forEach((samples, channel) => {
      const y = s * (.36 + channel * .29), points = [];
      this.line([[s * .08, y], [s * .92, y]], '#3c566c', .7);
      for (let i = 0; i < samples.length; i += 4) points.push([s * .08 + i / (samples.length - 1) * s * .84, y - samples[i] * s * .13]);
      this.line(points, channel ? '#54de99' : '#38acff', 1.7);
      this.text(channel ? 'R' : 'L', s * .08, y - s * .15, channel ? '#54de99' : '#38acff');
    });
  }
  spatial() {
    const s = this.size, c = this.ctx, cx = s / 2, cy = s * .49, r = s * .30;
    for (const scale of [.5, 1]) {c.beginPath(); c.arc(cx, cy, r * scale, 0, Math.PI * 2); c.strokeStyle = '#3e5b7355'; c.lineWidth = 1; c.stroke();}
    this.line([[cx - r, cy], [cx + r, cy]], '#3e5b73', 1);
    this.line([[cx, cy - r], [cx, cy + r]], '#3e5b73', 1);
    const points = [];
    for (let i = 0; i < this.samples[0].length; i += 2) {
      const l = this.samples[0][i], right = this.samples[1][i];
      points.push([cx + (l - right) * r * .7, cy - (l + right) * r * .7]);
    }
    c.save(); c.globalAlpha = .7; this.line(points, '#54de99', 1.1); c.restore();
    this.text('L', cx - r - 10, cy, '#38acff', 10, 'center');
    this.text('R', cx + r + 10, cy, '#54de99', 10, 'center');
    this.text('MID / SIDE · STEREO', cx, s * .15, '#8aa0b7', 9, 'center');
  }
  meters(nexus) {
    const c = this.ctx, s = this.size, start = s * .13, width = s * .75, count = 32, cell = width / count;
    const height = s * .095;
    const clubGradient=c.createLinearGradient(start,0,start+width,0);clubGradient.addColorStop(0,'#b84dff');clubGradient.addColorStop(1,'#ff4ecd');
    const nexusGradient=c.createLinearGradient(start,0,start+width,0);nexusGradient.addColorStop(0,'#288fff');nexusGradient.addColorStop(.58,'#38acff');nexusGradient.addColorStop(.60,'#19e68c');nexusGradient.addColorStop(.90,'#54f0a2');nexusGradient.addColorStop(1,'#ffffff');
    this.text(nexus ? 'NEXUS · STEREO LEVEL' : 'CLASSIC · STEREO LEVEL', s / 2, s * .23, '#9eb3c8', 10, 'center');
    [0, 1].forEach(channel => {
      const y = s * (.37 + channel * .20);
      this.text(channel ? 'R' : 'L', s * .075, y + height * .65, nexus ? (channel ? '#54de99' : '#38acff') : '#9eb3c8', 11, 'center');
      for (let i = 0; i < count; i++) {
        const db = -60 + (i + 1) / count * 60;
        const color = nexus ? (channel ? '#54de99' : '#38acff') : db > -6 ? '#ff5353' : db > -18 ? '#ffae43' : '#53df8b';
        c.globalAlpha = (i + 1) / count <= this.levels[channel] ? 1 : .13;
        c.fillStyle = nexus?nexusGradient:this.clubTheme?clubGradient:color; c.fillRect(start + i * cell, y, cell - 2, height);
      }
      c.globalAlpha = 1;
      const memory=channel?this.peakHoldR:this.peakHoldL;
      if(memory>.001){const peakX=start+Math.min(width-2.5,memory*width),color=nexus?'#ffffff':memory>.9?'#ffac80':'#f2fcff';c.save();c.fillStyle=color;c.globalAlpha=.28;c.fillRect(peakX-2,y-2,6.5,height+4);c.globalAlpha=1;c.fillRect(peakX,y-1,2.5,height+2);c.restore();}
      this.text(this.levels[channel] > 0 ? (this.levels[channel] * 60 - 60).toFixed(1) + ' dBFS' : '−∞ dBFS', start + width, y + height + s * .045, '#b6c8d8', 9, 'right');
    });
    [-60, -36, -18, -6, 0].forEach(db => this.text(String(db), start + (db + 60) / 60 * width, s * .76, '#7b91a8', 8, 'center'));
  }
}
window.DMAudioVisualizer = DMAudioVisualizer;


// Real MP3 analysis only: an inaudible observation path, never a BPM generator.
class DMIOSLiveAnalysisReader {
  constructor(context){
    this.context=context;this.main=context.createAnalyser();this.main.fftSize=2048;this.main.smoothingTimeConstant=.75;
    this.split=context.createChannelSplitter(2);this.channels=[context.createAnalyser(),context.createAnalyser()];
    this.channels.forEach((node,i)=>{node.fftSize=2048;this.split.connect(node,i);});
    this.sink=context.createGain();this.sink.gain.value=0;this.main.connect(this.sink);this.channels.forEach(node=>node.connect(this.sink));this.sink.connect(context.destination);
    this.sources=new Set();this.id='';this.bytes=new Uint8Array(0);this.frames=[];this.overlap=[];this.queue=[];this.decoding=false;this.readyUntil=0;this.nextAt=0;
    window.addEventListener('dm:live-bytes',event=>this.receive(event.detail));
  }
  start(url){
    const bridge=window.webkit?.messageHandlers?.dmLiveReader;
    if(!bridge||this.id||!url)return;
    this.id=String(Date.now())+'-'+Math.random().toString(16).slice(2);this.failed=false;this.headerRead=false;this.tagBytes=0;
    bridge.postMessage({action:'start',id:this.id,url});
  }
  stop(){
    if(this.id)window.webkit?.messageHandlers?.dmLiveReader?.postMessage({action:'stop',id:this.id});
    this.id='';this.bytes=new Uint8Array(0);this.frames=[];this.overlap=[];this.queue=[];this.readyUntil=0;this.nextAt=0;
    for(const node of this.sources){try{node.stop();node.disconnect();}catch{}}this.sources.clear();
  }
  get ready(){return !!this.id&&this.context.currentTime<this.readyUntil;}
  receive(packet){
    if(!packet||packet.id!==this.id||!this.id)return;
    if(packet.error){console.warn('Analisi LIVE nativa:',packet.error);this.failed=true;this.stop();return;}
    if(!packet.data)return;
    try{
      const binary=atob(packet.data),joined=new Uint8Array(this.bytes.length+binary.length);joined.set(this.bytes);for(let i=0;i<binary.length;i++)joined[this.bytes.length+i]=binary.charCodeAt(i);
      let at=0;
      if(!this.headerRead){if(joined.length<10){this.bytes=joined;return;}this.headerRead=true;if(joined[0]===73&&joined[1]===68&&joined[2]===51){this.tagBytes=10+((joined[6]&127)<<21)+((joined[7]&127)<<14)+((joined[8]&127)<<7)+(joined[9]&127);if(joined[5]&16)this.tagBytes+=10;if(this.tagBytes>8388608)throw Error('Tag MP3 troppo grande');}}
      if(this.tagBytes){at=Math.min(this.tagBytes,joined.length);this.tagBytes-=at;}
      while(at+4<=joined.length){
        const a=joined[at],b=joined[at+1],c=joined[at+2],version=(b>>3)&3,layer=(b>>1)&3,bitrateIndex=c>>4,rateIndex=(c>>2)&3;
        if(a!==255||(b&224)!==224||version===1||layer!==1||bitrateIndex===0||bitrateIndex===15||rateIndex===3){at++;continue;}
        const rate=[44100,48000,32000][rateIndex]/(version===3?1:version===2?2:4),kbps=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[bitrateIndex];
        const size=Math.floor((version===3?144000:72000)*kbps/rate)+((c>>1)&1);
        if(at+size>joined.length)break;
        this.frames.push({bytes:joined.slice(at,at+size),seconds:(version===3?1152:576)/rate});at+=size;
        if(this.frames.length>=48){
          const batch=this.overlap.concat(this.frames),skip=this.overlap.reduce((n,f)=>n+f.seconds,0),payload=new Uint8Array(batch.reduce((n,f)=>n+f.bytes.length,0));let offset=0;for(const f of batch){payload.set(f.bytes,offset);offset+=f.bytes.length;}
          this.queue.push({payload,skip,id:this.id});this.overlap=this.frames.slice(-10);this.frames=[];
          if(this.queue.length>4)throw Error('Decoder analisi in ritardo');
        }
      }
      this.bytes=joined.slice(at);if(this.bytes.length>262144)throw Error('Formato LIVE non decodificabile');this.decodeNext();
    }catch(error){console.warn('Analisi MP3:',error);this.failed=true;this.stop();}
  }
  decodeNext(){
    if(this.decoding||!this.id||!this.queue.length)return;
    const batch=this.queue.shift();this.decoding=true;
    this.context.decodeAudioData(batch.payload.buffer.slice(0)).then(buffer=>{
      if(batch.id!==this.id)return;
      const duration=buffer.duration-batch.skip;if(duration<=0)return;
      const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.main);source.connect(this.split);
      const at=Math.max(this.context.currentTime+.08,this.nextAt);if(at-this.context.currentTime>4)throw Error('Coda analisi troppo lunga');
      this.sources.add(source);source.onended=()=>{source.disconnect();this.sources.delete(source);};source.start(at,batch.skip,duration);this.nextAt=at+duration;this.readyUntil=this.nextAt;
    }).catch(error=>{console.warn('Decoder MP3 Safari:',error);if(batch.id===this.id){this.failed=true;this.stop();}}).finally(()=>{this.decoding=false;this.decodeNext();});
  }
}
