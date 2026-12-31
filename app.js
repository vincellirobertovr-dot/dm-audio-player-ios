const $ = id => document.getElementById(id), audio = $('audio');
const IS_ANDROID_APP = document.documentElement.dataset.platform === 'android';
const IS_IOS_APP = window.Capacitor?.getPlatform?.() === 'ios' || document.documentElement.dataset.platform === 'ios';
if(IS_IOS_APP)document.documentElement.classList.add('is-ios');
if(IS_IOS_APP)setTimeout(()=>{try{window.dmDismissIOSIntro?.();}catch(err){console.error(err);}},1800);
function updateLayout(){
  const main=document.querySelector('main'),nav=main.querySelector('nav'),player=document.querySelector('.player'),deck=document.querySelector('.deck'),slot=document.querySelector('.artwork-slot'),panel=$('playlist-panel'),visual=$('visual-panel'),details=document.querySelector('.details');
  const height=window.innerHeight;
  const originalVisual=panel.hidden;
  document.body.classList.toggle('original-visual-layout',originalVisual);
  main.style.height=height+'px';
  if(document.body.classList.contains('show-compilations')){syncYouTubePlayer();return;}
  if(document.body.classList.contains('explore-browser')){
    const browser=$('online-browser'),bottom=(parseFloat(getComputedStyle(main).paddingBottom)||0)+(parseFloat(getComputedStyle(player).paddingBottom)||0);
    browser.style.height=Math.max(0,height-browser.getBoundingClientRect().top-bottom)+'px';
    const list=$('online-list').hidden?$('online-genres'):$('online-list');list.style.height=Math.max(0,height-list.getBoundingClientRect().top-bottom)+'px';return;
  }
  const portrait=window.matchMedia('(orientation: portrait)').matches;
  const iosInsets=IS_IOS_APP?(parseFloat(getComputedStyle(main).paddingTop)||0)+(parseFloat(getComputedStyle(main).paddingBottom)||0):0;
  const available=Math.max(0,height-nav.offsetHeight-26-iosInsets-($('streaming-menu')?.offsetHeight||0)-($('live-settings')?.offsetHeight||0)-($('online-player-bar')?.offsetHeight||0));
  deck.style.height=available+'px';
  if(portrait){
    details.style.height='';
    // v0.1.28 geometry: square centered horizontally at the top of the deck.
    const boxSize=IS_IOS_APP&&mode==='local'?Math.max(1,Math.min(window.innerWidth*(innerWidth>=700?.64:.82),innerWidth>=700?460:310,available-details.offsetHeight-12)):isOnlinePlayback()?Math.max(120,Math.min(window.innerWidth*.76,available-details.offsetHeight-8)):Math.max(originalVisual?1:200,Math.min(window.innerWidth*.90,height-260));
    const artworkHeight=panel.hidden?boxSize:Math.max(220,available-details.offsetHeight-6);
    slot.style.height=artworkHeight+'px';slot.style.width='100%';
    slot.style.flex=panel.hidden?'0 0 '+boxSize+'px':'1 1 auto';
    panel.style.height=artworkHeight+'px';
    if(panel.hidden){
      slot.style.width=boxSize+'px';
      visual.style.width=boxSize+'px';visual.style.height=boxSize+'px';
    }
  }else{
    slot.style.flex='1 1 48%';slot.style.width='';slot.style.height=available+'px';details.style.height=available+'px';
    if(originalVisual){slot.style.width='100%';slot.style.height=deck.clientHeight+'px';}
    panel.style.height=available+'px';const size=Math.max(1,Math.min(slot.clientWidth,originalVisual?(mode==='stream'?Math.min(deck.clientHeight,height-70):height-70):available));
    visual.style.width=size+'px';visual.style.height=size+'px';
  }
  if(IS_IOS_APP&&mode==='local'&&panel.hidden){const size=Math.max(1,Math.min(parseFloat(visual.style.width)||460,innerWidth*(innerWidth>=700?.64:.82),innerWidth>=700?460:310,portrait?available-details.offsetHeight-12:available));visual.style.width=size+'px';visual.style.height=size+'px';slot.style.width=portrait?size+'px':slot.style.width;}
  if(IS_IOS_APP&&isLiveMode()&&panel.hidden){const size=Math.max(1,Math.min(innerWidth*(innerWidth>=700?.56:.74),innerWidth>=700?420:250,innerHeight*(innerWidth>=700?.46:.34),available-details.offsetHeight-8));visual.style.width=size+'px';visual.style.height=size+'px';slot.style.height=size+'px';if(portrait)slot.style.flex='0 0 '+size+'px';}
  if(typeof audioVisualizer!=='undefined')audioVisualizer.resize();
}
function normalizeLiveBaseUrl(raw){
  const fallback='http://192.168.1.101:7060/';
  let value=String(raw||'').trim();if(!value)return fallback;
  for(let depth=0;depth<6;depth++){
    let lower=value.toLowerCase();
    if(lower.startsWith('http%')||lower.startsWith('https%')||lower.startsWith('%2fremote-audio')){value=decodeURIComponent(value);continue;}
    const url=value.startsWith('/')?new URL(value,fallback):new URL(lower.startsWith('http://')||lower.startsWith('https://')?value:'http://'+value);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Indirizzo LIVE non valido');
    const marker=url.pathname.indexOf('/remote-audio');
    const recasterWrapper=url.pathname.startsWith('/recaster/');
    if(marker>=0||recasterWrapper){
      const target=url.searchParams.get('url')||url.searchParams.get('base');
      if(target){value=target;continue;}
      if(marker>=0){let tail=url.pathname.slice(marker+'/remote-audio'.length);while(tail.startsWith('/'))tail=tail.slice(1);if(tail){value=decodeURIComponent(tail);continue;}}
      if(url.hostname==='127.0.0.1'||url.hostname==='localhost'||url.hostname==='appassets.androidplatform.net'||url.origin===location.origin)return fallback;
    }
    if(url.hostname==='appassets.androidplatform.net'||url.origin===location.origin)throw Error('Usa IP:Porta del trasmettitore');
    return new URL('/',url).href;
  }
  throw Error('Indirizzo LIVE non valido');
}
function getLiveUrl(preferred){
  const candidates=[];if(preferred)candidates.push(preferred);
  try{if(IS_ANDROID_APP)candidates.push(window.AndroidMedia?.recasterUrl?.());}catch{}
  try{candidates.push(localStorage.getItem('dm-recaster-url'));}catch{}
  for(const raw of candidates){if(raw)try{return normalizeLiveBaseUrl(raw);}catch{}}
  return normalizeLiveBaseUrl('');
}
let recasterBase=getLiveUrl();
function recasterPath(kind){if(IS_IOS_APP)return new URL(({audio:'',metadata:'metadata',cover:'cover.jpg'})[kind]||'',recasterBase).href;return '/recaster/'+kind+'?base='+encodeURIComponent(recasterBase);}
function isLiveMode(){return mode==='stream'&&streamingSection==='live';}
function isOnlinePlayback(){return mode==='stream'&&streamingSection==='explore'&&!!onlineCurrent;}
audio.crossOrigin = 'anonymous';
const audioVisualizer = (()=>{try{return new DMAudioVisualizer(audio,$('visual-panel'),$('audio-visual'),$('visual-label'));}catch(err){console.error('Inizializzazione visualizzatore',err);if(!IS_IOS_APP)throw err;return {mode:0,unavailable:true,resize(){},updateMode(){},allowPlayback(){},silenceOutput(){},suspendProcessing(){},refresh(){},syncPlaybackFrame(){},liquidEnergy(){return 0;},prepare(){return Promise.resolve();}};}})();
const portraitMedia = window.matchMedia('(orientation: portrait)');
function portraitChanged(event) {
  if (IS_ANDROID_APP && event.matches) {audioVisualizer.mode = 0;audioVisualizer.updateMode();}
  updateLayout();
}
if(portraitMedia.addEventListener)portraitMedia.addEventListener('change',portraitChanged);
else portraitMedia.addListener(portraitChanged);
let mode = 'local', tracks = [], index = -1, timer, epoch = 0, liveTracks = [];
let liveMetadataGeneration=0,liveMetadataSequence=0,liveMetadataPending=null;
let liveTrackTiming=null;
let hiddenTrackKeys=new Set();try{const saved=JSON.parse(localStorage.getItem('dm_hidden_tracks')||'[]');if(Array.isArray(saved))hiddenTrackKeys=new Set(saved.filter(key=>typeof key==='string'));}catch{}
function hiddenTrackIdentity(track){const file=track.file||track,name=String(file.name||track.name||'').trim().normalize('NFC'),size=Number(file.size??track.size)||0;return name?'file:'+JSON.stringify([name,size]):track.id?'id:'+track.id:'';}
function isHiddenTrack(track){const key=hiddenTrackIdentity(track);return !!key&&hiddenTrackKeys.has(key);}
function hideTrackFromApp(track){
  const key=hiddenTrackIdentity(track);if(!key)return;
  const next=new Set(hiddenTrackKeys);next.add(key);
  try{localStorage.setItem('dm_hidden_tracks',JSON.stringify([...next]));}catch(error){status('Impossibile salvare i brani nascosti: memoria dell’app piena');return;}
  hiddenTrackKeys=next;const removed=tracks.indexOf(track),wasCurrent=removed===index,active=wasCurrent&&mode==='local';
  if(active){stop();audio.removeAttribute('src');audio.load();resumeState=null;pendingResume=null;try{localStorage.removeItem('dm-playback-resume');window.AndroidMedia?.savePlaybackResume?.('{}');}catch{}}
  playlistIds=playlistIds.filter(id=>id!==trackKey(track));tracks=tracks.filter(row=>!isHiddenTrack(row));
  if(wasCurrent){index=-1;if(mode==='local'&&tracks.length)load(Math.min(removed,tracks.length-1),false);else if(mode==='local')resetInfo();}
  else if(removed>=0&&removed<index)index--;
  savePlaylist();render();status('Nascosto dalla libreria dell’app · file conservato sul dispositivo');
}
let localPageState=null;
let streamingSection='live',youtubeVideoId='',compilationLoaded=false,compilationLoading=false;
let youtubeSelection=0,onlineCurrent=null,onlineQueue=[],onlineResult=[],onlineSearchGeneration=0;
let onlinePlaylist=[];try{onlinePlaylist=JSON.parse(window.AndroidMedia?.onlinePlaylist?.()||localStorage.getItem('dm-online-playlist')||'[]');if(!Array.isArray(onlinePlaylist))onlinePlaylist=[];}catch{}
let onlineCatalogLoading=null,onlineShowingSaved=false;
let genrePreviewObserver=null,genreRenderGeneration=0,genrePreviewActive=0,genrePreviewQueue=[];
function pumpGenrePreviews(){while(genrePreviewActive<4&&genrePreviewQueue.length){const job=genrePreviewQueue.shift();genrePreviewActive++;Promise.resolve().then(job).catch(()=>{}).finally(()=>{genrePreviewActive--;pumpGenrePreviews();});}}
function requireOnlineCatalog(){
  if(window.DMOnlineCatalog)return Promise.resolve(window.DMOnlineCatalog);
  if(onlineCatalogLoading)return onlineCatalogLoading;
  onlineCatalogLoading=new Promise((resolve,reject)=>{
    const script=document.createElement('script'),timer=setTimeout(()=>failed(),15000);
    function failed(){clearTimeout(timer);script.remove();onlineCatalogLoading=null;reject(Error('Catalogo online non caricato. Torna a Esplora per riprovare.'));}
    script.src='online-catalog.js?v='+encodeURIComponent(document.querySelector('meta[name="app-version"]').content);script.onload=()=>{clearTimeout(timer);if(window.DMOnlineCatalog)resolve(window.DMOnlineCatalog);else failed();};script.onerror=failed;document.head.appendChild(script);
  });return onlineCatalogLoading;
}
function setOnlineCategoryTitle(title){const heading=$('online-category-title');heading.textContent=title;heading.title=title;}
function onlineUrl(url){return window.DMOnlineCatalog?window.DMOnlineCatalog.proxy(url):url;}
function onlineAudioUrl(url){
  if(IS_IOS_APP)return new URL(url).href;
  if(!IS_ANDROID_APP)return onlineUrl(url);
  if(typeof window.AndroidMedia?.proxyAudioUrl!=='function')throw Error('Proxy audio nativo non disponibile');
  const proxy=AndroidMedia.proxyAudioUrl(url);if(!proxy)throw Error('Impossibile avviare il proxy audio locale');return proxy;
}
// iOS only: public HTTPS wrapper supplies the Referer required by YouTube.
const IOS_YOUTUBE_BRIDGE='https://vincellirobertovr-dot.github.io/dm-audio-player-ios/youtube-player.html';
let iosYouTubeBridge=null;
function closeIOSYouTubeBridge(){
  if(!iosYouTubeBridge)return;
  clearTimeout(iosYouTubeBridge.timer);iosYouTubeBridge.frame.remove();iosYouTubeBridge=null;
}
function sendIOSYouTubeCommand(command,values={}){
  const session=iosYouTubeBridge;if(!session||!session.ready)return false;
  session.frame.contentWindow?.postMessage({type:'dm-youtube-command',channel:session.channel,command,...values},new URL(IOS_YOUTUBE_BRIDGE).origin);return true;
}
function openIOSYouTubeBridge(video){
  closeIOSYouTubeBridge();
  window.webkit?.messageHandlers?.dmYouTubePlayer?.postMessage({action:'close'});
  const frame=document.createElement('iframe'),channel=crypto.randomUUID();
  const session={frame,channel,videoId:video.id,ready:false,timer:null};iosYouTubeBridge=session;
  frame.title=video.title;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
  function fallback(){
    if(iosYouTubeBridge!==session||youtubeVideoId!==video.id)return;
    clearTimeout(session.timer);frame.remove();iosYouTubeBridge=null;
    if(window.webkit?.messageHandlers?.dmYouTubePlayer){requestAnimationFrame(syncYouTubePlayer);}
    else{const direct=document.createElement('iframe');direct.title=video.title;direct.allow=frame.allow;direct.allowFullscreen=true;direct.referrerPolicy=frame.referrerPolicy;direct.src='https://www.youtube-nocookie.com/embed/'+video.id+'?autoplay=1&playsinline=1&controls=1';$('youtube-container').appendChild(direct);}
    if(!navigator.onLine)status('YouTube richiede una connessione Internet');
  }
  session.fallback=fallback;frame.onerror=fallback;
  frame.src=IOS_YOUTUBE_BRIDGE+'?'+new URLSearchParams({v:video.id,channel,build:document.querySelector('meta[name="app-version"]')?.content||''});
  $('youtube-container').appendChild(frame);
  session.timer=setTimeout(fallback,12000);
  if(!navigator.onLine)fallback();
}
window.addEventListener('message',event=>{
  const session=iosYouTubeBridge,data=event.data;
  if(!IS_IOS_APP||!session||event.origin!==new URL(IOS_YOUTUBE_BRIDGE).origin||event.source!==session.frame.contentWindow||data?.type!=='dm-youtube-event'||data.channel!==session.channel||data.videoId!==session.videoId)return;
  if(data.event==='bridgeReady'){clearTimeout(session.timer);session.timer=setTimeout(session.fallback,20000);}
  else if(data.event==='onReady'){clearTimeout(session.timer);session.ready=true;}
  else if(data.event==='onStateChange'){session.frame.dataset.youtubeState=String(data.state);}
  else if(data.event==='onError'){if(data.code===153||data.code===-1)session.fallback();else status('YouTube · errore '+data.code);}
});

function closeCompilationPlayer(){
  youtubeSelection++;
  if(IS_IOS_APP)closeIOSYouTubeBridge();
  youtubeVideoId='';if(IS_IOS_APP)window.webkit?.messageHandlers?.dmYouTubePlayer?.postMessage({action:'close'});try{window.AndroidMedia?.closeYouTubePlayer?.();}catch{}
  $('youtube-container').replaceChildren();$('youtube-panel').hidden=true;$('compilation-grid').hidden=false;
  $('youtube-strip').replaceChildren();document.body.classList.remove('youtube-playing');updateLayout();
}
function updateLiveIndicator(connected=false){$('stream-live').classList.toggle('is-live-connected',connected&&mode==='stream'&&streamingSection==='live'&&!audio.paused);}
window.dmCloseYouTube=closeCompilationPlayer;
function syncYouTubePlayer(){
  if(!youtubeVideoId||mode!=='stream'||streamingSection!=='compilations'||(IS_IOS_APP&&iosYouTubeBridge))return;
  const ios=IS_IOS_APP&&window.webkit?.messageHandlers?.dmYouTubePlayer;
  if(!ios&&(!IS_ANDROID_APP||typeof window.AndroidMedia?.youtubePlayer!=='function'))return;
  const r=$('youtube-container').getBoundingClientRect();if(r.width<1||r.height<1)return;
  const state={videoId:youtubeVideoId,viewportWidth:innerWidth,x:r.left,y:r.top,width:r.width,height:r.height};
  if(ios)ios.postMessage(state);else AndroidMedia.youtubePlayer(JSON.stringify(state));
}
function pausePreviousAudioForYouTube(){
  const native=window.DMEnhancements?.nativeSnapshot?.();
  if(native?.playing||!audio.paused||streamWanted){persistPlaybackPosition(true);pause();}
  playIcon(false);
}
function setStreamingSection(section,resumeLive=false){
  updateLiveIndicator(false);
  if(section==='compilations')pausePreviousAudioForYouTube();else pause();playIcon(false);clearInterval(timer);epoch++;audio.removeAttribute('src');audio.load();onlineCurrent=null;onlineSearchGeneration++;document.body.classList.remove('online-playing','online-preview','explore-browser','live-ready','live-cover-ready');$('online-player-bar').hidden=true;
  window.AndroidMedia?.closeYouTubeBrowser?.();closeCompilationPlayer();streamingSection=['compilations','explore'].includes(section)?section:'live';
  const compilation=mode==='stream'&&streamingSection==='compilations';
  document.body.classList.toggle('explore-theme',mode==='stream'&&streamingSection==='explore');
  document.body.classList.toggle('show-compilations',compilation);$('stream-compilations').hidden=!compilation;
  $('streaming-menu').hidden=mode!=='stream';$('stream-live').setAttribute('aria-pressed',String(!compilation));$('stream-compilation').setAttribute('aria-pressed',String(compilation));
  $('stream-live').setAttribute('aria-pressed',String(isLiveMode()));$('stream-explore').setAttribute('aria-pressed',String(mode==='stream'&&streamingSection==='explore'));
  $('live-settings').hidden=!isLiveMode();$('online-browser').hidden=mode!=='stream'||streamingSection!=='explore';
  if(mode==='stream'){mediaState('paused');resetInfo();streamSignature='';const panel=$('playlist-panel'),visual=$('visual-panel');panel.hidden=true;panel.style.display='none';visual.hidden=false;visual.style.display='block';document.body.classList.remove('playlist-open');$('playlist-toggle').setAttribute('aria-expanded','false');for(const id of ['prev','next','seek','playback-mode'])$(id).disabled=true;$('streaming-artwork').hidden=!isLiveMode();if(isLiveMode()){scrolling('title','In attesa della diretta');scrolling('artist','DM Recaster Pro');}}
  if(mode==='local'||isLiveMode())saveBluetoothSource();
  if(compilation){pausePreviousAudioForYouTube();playIcon(false);clearInterval(timer);epoch++;loadCompilations();}
  else if(mode==='stream'&&streamingSection==='explore'){document.body.classList.add('explore-browser');renderOnlineGenres();}
  else if(isLiveMode()){startLiveMetadataPolling();if(resumeLive)play();}
  updateLayout();
}
function openCompilation(video){
  if(!/^[\w-]{11}$/.test(video.id))return;
  pausePreviousAudioForYouTube();try{window.AndroidMedia?.closeYouTubePlayer?.();}catch{}$('youtube-container').replaceChildren();youtubeVideoId=video.id;$('compilation-grid').hidden=true;$('youtube-panel').hidden=false;$('youtube-title').textContent=video.title;document.body.classList.add('youtube-playing');
  for(const tile of $('youtube-strip').children){const active=tile.dataset.videoId===video.id;tile.classList.toggle('is-active',active);tile.setAttribute('aria-pressed',String(active));}
  $('youtube-external').href='https://www.youtube.com/watch?v='+video.id;
  if(IS_IOS_APP){openIOSYouTubeBridge(video);}
  else if(IS_ANDROID_APP){requestAnimationFrame(syncYouTubePlayer);}
  else{
    const frame=document.createElement('iframe');frame.title=video.title;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.src='https://www.youtube-nocookie.com/embed/'+video.id+'?autoplay=1&playsinline=1&enablejsapi=1&rel=0&origin='+encodeURIComponent(location.origin);$('youtube-container').appendChild(frame);
  }
  updateLayout();
}
function compilationGroupTitle(title){
  if(/\b90(?:'s)?\s*hit/i.test(title))return "90's Hits";
  if(/\b2000\b/.test(title))return '2000 Hits';
  if(/christmas|xmas|natale/i.test(title))return 'Christmas';
  if(/deep\s*house/i.test(title))return 'Deep House';
  if(/history of house/i.test(title))return 'The History of House Music';
  if(/lounge|chillout/i.test(title))return 'Lounge & Chillout';
  return title.split('|')[0].replace(/\bvol\.?\s*\d+\b/ig,'').replace(/\s*(?:by\s*)?@DanceMusicRobDJ.*$/i,'').replace(/\s+compilation\b/ig,'').replace(/\s+/g,' ').trim()||'Compilation';
}
function videoTile(video,className){
  const tile=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');tile.className=className;tile.type='button';image.alt='';image.loading='lazy';image.src='https://i.ytimg.com/vi/'+video.id+'/hqdefault.jpg';image.onerror=()=>{image.onerror=null;image.src=DEFAULT_COVER;};label.textContent=video.title;tile.append(image,label);return tile;
}
async function openCompilationGroup(group){
  const selection=++youtubeSelection;
  if(group.playlistId){$('compilation-status').textContent='Caricamento '+group.title+'…';try{const data=IS_IOS_APP?await (await requireOnlineCatalog()).youtubeCatalog(group.playlistId):await (async()=>{const r=await DMCompat.fetchWithTimeout('/api/youtube?playlist='+encodeURIComponent(group.playlistId),{},45000);if(!r.ok)throw Error();return r.json();})();if(!data.videos?.length)throw Error(data.error||'Video non disponibili');if(selection!==youtubeSelection||mode!=='stream'||streamingSection!=='compilations')return;group.videos=data.videos.sort((a,b)=>(Date.parse(b.published)||0)-(Date.parse(a.published)||0));}catch(e){if(selection===youtubeSelection)$('compilation-status').textContent=e.message||'Video non disponibili. Riprova.';return;}}
  $('youtube-strip').replaceChildren();
  for(const video of group.videos){const tile=videoTile(video,'youtube-video-tile');tile.dataset.videoId=video.id;tile.title=video.title;tile.setAttribute('aria-label','Riproduci '+video.title);tile.onclick=()=>openCompilation(video);$('youtube-strip').appendChild(tile);}
  $('youtube-strip').scrollLeft=0;openCompilation(group.videos[0]);
}
function renderYouTubeCatalog(data){
  if(!data.playlists?.length){renderCompilations((data.videos||[]).concat(data.featured||[]));return;}
  $('compilation-grid').replaceChildren();
  for(const group of data.playlists){if(!/^[\w-]{10,160}$/.test(group.playlistId||''))continue;
    const tile=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');tile.type='button';tile.className='compilation-tile';image.src=/^https:\/\//.test(group.thumbnail||'')?group.thumbnail:DEFAULT_COVER;image.alt='';image.loading='lazy';image.onerror=()=>{image.onerror=null;image.src=DEFAULT_COVER;};label.textContent=group.title+(group.podcast?' · Podcast':'');tile.append(image,label);tile.onclick=()=>openCompilationGroup(group);$('compilation-grid').appendChild(tile);
  }
}
async function renderOnlineGenres(){
  onlineShowingSaved=false;setOnlineCategoryTitle('Generi e compilation');
  $('online-list').hidden=true;$('online-back').hidden=true;$('online-genres').hidden=false;$('online-message').textContent='Musica gratuita · Audius e Archive.org';$('online-genres').replaceChildren();
  const generation=++genreRenderGeneration;if(genrePreviewObserver)genrePreviewObserver.disconnect();genrePreviewQueue=[];
  let catalog;try{catalog=await requireOnlineCatalog();}catch(e){if(generation===genreRenderGeneration)$('online-message').textContent=e.message;return;}
  if(generation!==genreRenderGeneration||mode!=='stream'||streamingSection!=='explore'||$('online-genres').hidden)return;
  const usedCovers=new Set(),tiles=[];
  for(const [i,category] of catalog.categories.entries()){
    const tile=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');tile.type='button';tile.className='compilation-tile genre-tile';tile.style.background='linear-gradient(140deg,hsl('+i*137.5%360+',55%,26%),hsl('+((i*137.5+70)%360)+',65%,12%))';image.alt='';image.hidden=false;image.crossOrigin='anonymous';image.style.opacity='1';image.loading='eager';image.src=catalog.illustratedCover(category);tile.dataset.categoryId=category.id;label.textContent=category.title;tile.append(image,label);tile.onclick=()=>searchOnline(category.query,category.genre,category.netlabels,category);$('online-genres').appendChild(tile);
    const load=()=>{if(tile.dataset.previewQueued)return;tile.dataset.previewQueued='true';genrePreviewQueue.push(async()=>{
      if(generation!==genreRenderGeneration||!tile.isConnected||mode!=='stream'||streamingSection!=='explore')return;
      const tracks=await catalog.previews(category);if(generation!==genreRenderGeneration||!tile.isConnected)return;
      const candidates=tracks.filter(t=>t.coverUrl&&!usedCovers.has(t.coverUrl)).concat(tracks.filter(t=>t.coverUrl&&usedCovers.has(t.coverUrl)));
      const next=()=>{if(generation!==genreRenderGeneration||!tile.isConnected)return;const preview=candidates.shift();if(!preview){image.onload=null;image.onerror=null;image.style.opacity='1';image.src=catalog.illustratedCover(category);return;}usedCovers.add(preview.coverUrl);const urls=[...new Set([preview.coverUrl,preview.thumbnailUrl].filter(Boolean))];image.onload=()=>{if(generation!==genreRenderGeneration||!tile.isConnected||image.src.startsWith('data:image/svg+xml'))return;image.hidden=false;image.style.opacity='';tile.classList.add('has-genre-cover');catalog.saveRealCover(category,preview,image);};image.onerror=()=>{if(urls.length){image.src=onlineUrl(urls.shift());return;}usedCovers.delete(preview.coverUrl);tile.classList.remove('has-genre-cover');image.style.opacity='0';next();};image.hidden=false;image.src=onlineUrl(urls.shift());};next();
    });pumpGenrePreviews();};tiles.push({tile,load});
  }
  $('online-genres').scrollTop=0;updateLayout();
  for(const {load} of tiles)load();
}
function saveOnlineTrack(track){
  const found=onlinePlaylist.findIndex(t=>t.id===track.id);if(found>=0)onlinePlaylist.splice(found,1);else onlinePlaylist.push({...track});
  requestAnimationFrame(()=>window.DMEnhancements?.updateQuickActions?.());const json=JSON.stringify(onlinePlaylist);localStorage.setItem('dm-online-playlist',json);window.AndroidMedia?.saveOnlinePlaylist?.(json);renderOnlineList(onlineShowingSaved?onlinePlaylist.slice():onlineResult);
}
function renderOnlineList(rows){
  onlineResult=rows;$('online-genres').hidden=true;$('online-list').hidden=false;$('online-back').hidden=false;$('online-list').replaceChildren();
  for(const track of rows){const row=document.createElement('li'),choose=document.createElement('button'),image=document.createElement('img'),info=document.createElement('span'),title=document.createElement('strong'),meta=document.createElement('small');
    choose.type='button';choose.className='online-choose';image.src=(track.thumbnailUrl||track.coverUrl)?onlineUrl(track.thumbnailUrl||track.coverUrl):DEFAULT_COVER;image.alt='';image.loading='lazy';image.onerror=()=>{image.dataset.fallback='true';image.onerror=null;image.src=DEFAULT_COVER;};const selectedCategory=window.dmLastOnlineSearch?.category;image.crossOrigin='anonymous';image.onload=()=>{if(selectedCategory&&!onlineShowingSaved&&!$('online-list').hidden&&!image.dataset.fallback&&window.dmLastOnlineSearch?.category?.id===selectedCategory.id&&window.DMOnlineCatalog&&!DMOnlineCatalog.realCover(selectedCategory)){DMOnlineCatalog.saveRealCover(selectedCategory,track,image);const tile=Array.from($('online-genres').children).find(t=>t.dataset.categoryId===selectedCategory.id);if(tile){const cached=DMOnlineCatalog.realCover(selectedCategory),cover=tile.querySelector('img');cover.src=cached.data||onlineUrl(cached.url);cover.style.opacity='';tile.classList.add('has-genre-cover');}}};title.textContent=track.title||'Brano senza titolo';title.title=title.textContent;info.className='online-info';meta.className='online-meta';const artist=document.createElement('span'),duration=document.createElement('time');artist.className='online-author';artist.textContent=track.artist||'Artista non disponibile';artist.title=artist.textContent;duration.className='online-duration';duration.textContent=time(track.duration);const badge=document.createElement('span');badge.className='online-format';badge.textContent=track.format||'MP3';meta.append(artist,duration,badge);info.append(title,meta);choose.append(info);choose.setAttribute('aria-label','Riproduci '+title.textContent+' · '+artist.textContent);choose.onclick=()=>{onlineQueue=rows;playOnlineTrack(track);};
    const preview=document.createElement('button'),previewIcon=document.createElement('span');preview.type='button';preview.className='online-preview-toggle';preview.dataset.trackId=track.id;preview.dataset.title=track.title||'Brano';previewIcon.className='online-preview-icon';preview.append(image,previewIcon);preview.onclick=event=>{event.stopPropagation();previewOnlineTrack(track,rows);};
    const download=document.createElement('button');download.type='button';download.textContent='↓';download.title=track.downloadUrl?'Scarica in Music':'Download non abilitato dall’artista';download.setAttribute('aria-label',download.title);download.disabled=!track.downloadUrl;download.onclick=()=>downloadOnlineTrack(track);
    const add=document.createElement('button');add.type='button';const saved=onlinePlaylist.some(t=>t.id===track.id);add.textContent=saved?'✓':'+';add.title=saved?'Rimuovi dalla Playlist Online':'Aggiungi alla Playlist Online';add.setAttribute('aria-label',add.title);add.onclick=()=>saveOnlineTrack(track);const actions=document.createElement('div');actions.className='online-actions';actions.append(download,add);row.dataset.trackId=track.id;row.append(preview,choose,actions);$('online-list').appendChild(row);
  }
  window.DMEnhancements?.markOnlineRows?.();updateOnlinePreviewButtons();if(onlineShowingSaved)window.DMEnhancements?.scrollCurrent?.($('online-list'));
  if(!rows.length)$('online-message').textContent='Nessun brano disponibile.';
  updateLayout();
}
async function searchOnline(query='',genre='',netlabels=false,category=null){
  window.dmLastOnlineSearch={query,genre,netlabels,category};
  setOnlineCategoryTitle(category?.title||query.trim()||genre||(netlabels?'Netlabels Archive.org':'Trending'));
  onlineShowingSaved=false;
  const generation=++onlineSearchGeneration;renderOnlineList([]);$('online-message').textContent='Ricerca nei cataloghi…';
  const current=()=>generation===onlineSearchGeneration&&streamingSection==='explore'&&mode==='stream';
  try{const catalog=await requireOnlineCatalog();if(!current())return;const result=await catalog.search(query,genre,netlabels,rows=>{if(current()&&rows.length){renderOnlineList(rows);$('online-message').textContent=rows.length+' brani · ricerca in corso…';}},category);if(!current())return;renderOnlineList(result.tracks);$('online-message').textContent=result.tracks.length?' '+result.tracks.length+' brani'+(result.partial?' · un catalogo non è al momento raggiungibile':''):'Nessun brano disponibile nei cataloghi gratuiti per questa ricerca.';}catch(e){if(current())$('online-message').textContent=e.message;}
}
function downloadOnlineTrack(track){
  if(!track.downloadUrl)return;if(IS_ANDROID_APP&&window.AndroidMedia?.downloadOnline){AndroidMedia.downloadOnline(JSON.stringify(track));$('online-message').textContent='Preparazione download…';}
  else{const link=document.createElement('a');link.href=track.downloadUrl;link.download=track.title+'.'+track.format.toLowerCase();link.target='_blank';link.rel='noopener';link.click();}
}
window.dmDownloadResult=message=>{$('online-message').textContent=message;status(message);};
function updateOnlinePreviewButtons(){
  const native=window.DMEnhancements?.nativeSnapshot?.(),playing=native?native.playing:!audio.paused&&!audio.ended;
  for(const button of $('online-list').querySelectorAll('.online-preview-toggle')){const active=button.dataset.trackId===onlineCurrent?.id,on=active&&playing;button.setAttribute('aria-label',(on?'Metti in pausa anteprima: ':'Ascolta anteprima: ')+button.dataset.title);button.setAttribute('aria-pressed',String(on));button.querySelector('.online-preview-icon').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(on?'M7 5h4v14H7zM14 5h4v14h-4z':'M8 5v14l11-7z')+'"/></svg>';}
  window.DMEnhancements?.markOnlineRows?.();
}
async function previewOnlineTrack(track,rows,forceStart=false){
  if(IS_IOS_APP&&!window.DMOnlineCatalog){$('online-message').textContent='Catalogo in caricamento: riprova tra un istante';requireOnlineCatalog().catch(()=>{});return;}
  const selection=onlineSearchGeneration;if(!window.DMOnlineCatalog)try{await requireOnlineCatalog();}catch(e){$('online-message').textContent=e.message;return;}if(mode!=='stream'||streamingSection!=='explore'||selection!==onlineSearchGeneration)return;
  if(onlineCurrent?.id===track.id&&!forceStart&&!audio.ended){togglePlayback();updateOnlinePreviewButtons();return;}
  window.DMEnhancements?.releaseNativePlayback?.();pause();mediaState('paused');onlineQueue=rows;onlineCurrent=track;streamWanted=false;clearInterval(timer);epoch++;
  document.body.classList.remove('online-playing');document.body.classList.add('explore-browser','online-preview');$('online-browser').hidden=false;$('online-player-bar').hidden=true;$('visual-panel').hidden=true;
  try{audio.preload='auto';audio.src=onlineAudioUrl(track.url);}catch(e){$('online-message').textContent=e.message;return;}const previewStart=IS_IOS_APP?play():null;resetInfo();present({...track,coverUrl:track.coverUrl?onlineUrl(track.coverUrl):DEFAULT_COVER});if(!IS_IOS_APP)play();if(previewStart)previewStart.catch(error=>console.error('Anteprima iOS',error));window.DMEnhancements?.onlineStarted?.(track);updateOnlinePreviewButtons();updateLayout();
}
async function playOnlineTrack(track){
  const continuing=onlineCurrent?.id===track.id&&(window.DMEnhancements?.nativeActive||audio.getAttribute('src')&&!audio.error&&!audio.ended);
  if(!continuing)window.DMEnhancements?.releaseNativePlayback?.();
  const selection=onlineSearchGeneration;if(!window.DMOnlineCatalog)try{await requireOnlineCatalog();}catch(e){$('online-message').textContent=e.message;return;}if(mode!=='stream'||streamingSection!=='explore'||selection!==onlineSearchGeneration)return;
  if(!continuing){pause();mediaState('paused');}onlineCurrent=track;streamWanted=false;clearInterval(timer);epoch++;
  document.body.classList.remove('explore-browser','online-preview');document.body.classList.add('online-playing');$('online-browser').hidden=true;$('online-player-bar').hidden=false;$('streaming-artwork').hidden=true;
  const panel=$('playlist-panel'),visual=$('visual-panel');panel.hidden=true;panel.style.display='none';visual.hidden=false;visual.style.display='block';visual.tabIndex=0;document.body.classList.remove('playlist-open');
  $('online-strip').replaceChildren();for(const t of onlineQueue){const tile=videoTile({id:'',title:t.title},'youtube-video-tile');const image=tile.querySelector('img');image.src=(t.thumbnailUrl||t.coverUrl)?onlineUrl(t.thumbnailUrl||t.coverUrl):DEFAULT_COVER;tile.classList.toggle('is-active',t.id===track.id);tile.dataset.trackId=t.id;tile.onclick=()=>playOnlineTrack(t);$('online-strip').appendChild(tile);}
  for(const id of ['prev','next','seek','playback-mode'])$(id).disabled=false;
  if(!continuing){try{audio.preload='auto';audio.src=onlineAudioUrl(track.url);}catch(e){status(e.message);$('online-message').textContent=e.message;return;}resetInfo();}present({...track,coverUrl:track.coverUrl?onlineUrl(track.coverUrl):DEFAULT_COVER});updateLayout();if(!continuing||audio.paused&&!window.DMEnhancements?.nativeActive)play();window.DMEnhancements?.onlineStarted?.(track);
}
function leaveOnlinePlayer(){document.body.classList.remove('online-playing');document.body.classList.add('explore-browser','online-preview');$('online-browser').hidden=false;$('online-player-bar').hidden=true;$('visual-panel').hidden=true;renderOnlineList(onlineResult);updateLayout();window.DMEnhancements?.scrollCurrent?.($('online-list'),onlineShowingSaved?'start':'center');}
function stepOnline(direction){if(!onlineQueue.length)return;const position=onlineQueue.findIndex(t=>t.id===onlineCurrent?.id);const next=direction>0&&shuffle&&onlineQueue.length>1?(position+1+Math.floor(Math.random()*(onlineQueue.length-1)))%onlineQueue.length:(position+direction+onlineQueue.length)%onlineQueue.length;if(document.body.classList.contains('explore-browser'))previewOnlineTrack(onlineQueue[next],onlineQueue,true);else playOnlineTrack(onlineQueue[next]);}
function renderCompilations(videos){
  $('compilation-grid').replaceChildren();
  const seen=new Set(),groups=new Map();
  for(const video of videos.filter(v=>v&&/^[\w-]{11}$/.test(v.id)&&typeof v.title==='string'&&!seen.has(v.id)&&seen.add(v.id)).slice(0,30)){
    const title=compilationGroupTitle(video.title);if(!groups.has(title))groups.set(title,{title,videos:[]});groups.get(title).videos.push(video);
  }
  for(const group of groups.values()){
    group.videos.sort((a,b)=>(Date.parse(b.published)||0)-(Date.parse(a.published)||0)||Number((b.title.match(/vol\.?\s*(\d+)/i)||[])[1]||0)-Number((a.title.match(/vol\.?\s*(\d+)/i)||[])[1]||0));
    const tile=videoTile(group.videos[0],'compilation-tile');tile.lastChild.textContent=group.title;tile.setAttribute('aria-label','Apri '+group.title);tile.onclick=()=>openCompilationGroup(group);$('compilation-grid').appendChild(tile);
  }
}
async function loadCompilations(force=false){
  if(compilationLoaded||compilationLoading)return;compilationLoading=true;
  let cached;try{cached=JSON.parse(localStorage.getItem('dm-youtube-catalog')||'null');if(cached?.videos?.length)renderYouTubeCatalog(cached);}catch{}
  $('compilation-status').textContent='Aggiornamento compilation…';
  try{
    const data=IS_IOS_APP?await (await requireOnlineCatalog()).youtubeCatalog():await (async()=>{const response=await DMCompat.fetchWithTimeout('/api/youtube'+(force?'?refresh=1':''),{cache:'no-store'},150000);if(!response.ok)throw Error();return response.json();})();if(!Array.isArray(data.videos)||!data.videos.length)throw Error();
    renderYouTubeCatalog(data);try{localStorage.setItem('dm-youtube-catalog',JSON.stringify(data));}catch{}compilationLoaded=true;
    $('compilation-status').textContent=data.playlists?.length?(data.catalogStale||data.playlists.some(p=>p.catalogPartial)?'Playlist e podcast · elenco parziale salvato':'Playlist e podcast · @DanceMusicRobDJ'):'Compilation dal feed · catalogo playlist non disponibile';
  }catch{
    if(cached?.videos?.length){renderYouTubeCatalog(cached);compilationLoaded=true;}
    else try{const response=await fetch('youtube-fallback.json');const data=await response.json();renderYouTubeCatalog(data);compilationLoaded=true;}catch{}
    $('compilation-status').textContent=compilationLoaded?'Elenco salvato · serve Internet per riprodurre i video':'Compilation non disponibili · riprova dalla pagina Streaming';
  }finally{compilationLoading=false;updateLayout();}
}
let presentation = null, streamTrack = null, streamSignature = '', coverEpoch = 0;
let liveArtworkState=null;
let readQueue = Promise.resolve();
let libraryView = 'playlist', libraryGroup = null;
let playlistIds=[];
try {playlistIds=JSON.parse(IS_ANDROID_APP && window.AndroidMedia?.playlist ? AndroidMedia.playlist() : localStorage.getItem('dm-personal-playlist') || '[]');if(!Array.isArray(playlistIds))playlistIds=[];}catch{}
const trackKey=t=>t?.id || (t?.file?.name || '')+':'+(t?.file?.size || 0);
let resumeState=null,pendingResume=null,loadedTrackKey='',lastResumeWrite=0;
try{
  const local=JSON.parse(localStorage.getItem('dm-playback-resume')||'null');
  const native=IS_ANDROID_APP&&window.AndroidMedia?.playbackResume?JSON.parse(AndroidMedia.playbackResume()||'null'):null;
  resumeState=native&&(!local||(native.updatedAt||0)>=(local.updatedAt||0))?native:local;
}catch{}
function persistPlaybackPosition(force=false){
  const track=tracks[index];
  if(mode!=='local'||!track||pendingResume||loadedTrackKey!==trackKey(track)||audio.readyState<1||audio.getAttribute('src')!==track.url)return;
  const position=Number(audio.currentTime);if(!Number.isFinite(position)||position<0)return;
  if(!force&&Date.now()-lastResumeWrite<1000)return;
  lastResumeWrite=Date.now();resumeState={lastTrackKey:trackKey(track),lastPosition:position,name:track.file.name,size:track.file.size||0,updatedAt:lastResumeWrite};
  try{localStorage.setItem('dm-playback-resume',JSON.stringify(resumeState));localStorage.setItem('lastTrackKey',resumeState.lastTrackKey);localStorage.setItem('lastPosition',String(position));}catch{}
  try{window.AndroidMedia?.savePlaybackResume?.(JSON.stringify(resumeState));}catch{}
}
function restoreLastTrack(){
  if(!tracks.length)return;
  const queue=playlistTracks(),matches=t=>resumeState&&(trackKey(t)===resumeState.lastTrackKey||resumeState.name===t.file.name&&Number(resumeState.size)===t.file.size);
  const saved=queue.find(matches)||tracks.find(matches);
  const target=saved||queue[0]||tracks[0];
  load(tracks.indexOf(target),false,true,saved?Math.max(0,Number(resumeState.lastPosition)||0):null);
}
async function syncAutoSources(includeGenres=true){
  if(!IS_ANDROID_APP||!window.AndroidMedia?.syncAutoSources)return;
  try{const payload={liveUrl:recasterBase};if(includeGenres){const catalog=await requireOnlineCatalog();payload.categories=catalog.autoCategories();}
    if(isLiveMode()&&streamTrack)payload.liveMetadata={title:streamTrack.title||'',artist:streamTrack.artist||'',artwork:streamTrack.artwork||'',coverUrl:liveArtworkState?.status==='ready'?liveArtworkState.url:'',bpm:streamTrack.bpm||'',broadcastName:streamTrack.broadcastName||''};
    AndroidMedia.syncAutoSources(JSON.stringify(payload));
  }catch(e){console.warn('Sincronizzazione sorgenti Android Auto',e);}
}
function syncAutoPlaylist(){
  if(!IS_ANDROID_APP||!window.AndroidMedia?.syncAutoPlaylist)return;
  const queue=playlistTracks(),current=tracks[index],position=queue.indexOf(current);
  AndroidMedia.syncAutoPlaylist(JSON.stringify({tracks:queue.map(t=>({id:t.id||trackKey(t),name:t.file.name,size:t.file.size||0,title:t.title,artist:t.artist||'',duration:durationSeconds(t.duration),url:t.url})),currentId:position>=0?(current.id||trackKey(current)):'',index:position}));
}
function savePlaylist(){window.DMEnhancements?.updateQuickActions?.();const json=JSON.stringify(playlistIds);localStorage.setItem('dm-personal-playlist',json);window.AndroidMedia?.savePlaylist?.(json);syncAutoPlaylist();}
function playlistTracks(){return tracks.filter(t=>playlistIds.includes(trackKey(t))).sort((a,b)=>playlistIds.indexOf(trackKey(a))-playlistIds.indexOf(trackKey(b)));}
function addToPlaylist(t){if(!playlistIds.includes(trackKey(t))){playlistIds.push(trackKey(t));savePlaylist();render();}}
function importMusic(){$('files').click();}
function exportPlaylist(){
  const entries=playlistTracks().map(t=>({id:trackKey(t),title:t.title||'',artist:t.artist||'',name:t.file.name,size:t.file.size||0,
    folder:t.folder||'',path:t.file.webkitRelativePath||[t.folder,t.file.name].filter(Boolean).join('/'),uri:t.uri||''}));
  const json=JSON.stringify({format:'dm-player-playlist',version:1,tracks:entries},null,2);
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  if(blob.size>2*1024*1024){status('Playlist troppo grande');return;}
  if(IS_ANDROID_APP && window.AndroidMedia?.exportPlaylist){AndroidMedia.exportPlaylist(json);return;}
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='DM-Playlist.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Playlist salvata');
}
function parsePlaylist(text){
  text=String(text).replace(/^\uFEFF/,'').trim();
  if(text[0]==='{'||text[0]==='['){const data=JSON.parse(text),items=Array.isArray(data)?data:data.tracks;if(!Array.isArray(items))throw Error('Playlist JSON non valida');if(items.length>10000)throw Error('Playlist troppo grande');return items.map(item=>typeof item==='string'?{path:item}:item).filter(item=>item&&typeof item==='object');}
  const entries=[];let info='';
  for(const raw of text.split(/\r?\n/)){const line=raw.trim();if(!line)continue;if(line.startsWith('#EXTINF:')){info=line.slice(line.indexOf(',')+1);continue;}if(line.startsWith('#'))continue;
    const parts=info.split(/\s+-\s+/);entries.push({path:line,title:parts.length>1?parts.slice(1).join(' - '):info,artist:parts.length>1?parts[0]:''});info='';if(entries.length>10000)throw Error('Playlist troppo grande');}
  return entries;
}
function loadPlaylistText(text){
  try{
    const entries=parsePlaylist(text),ids=[];let missing=0;
    const normalize=value=>{let s=String(value||'');try{s=decodeURIComponent(s);}catch{}return s.replace(/\\/g,'/').replace(/^file:\/\//i,'').replace(/\/+$/,'').normalize('NFKC').toLowerCase();};
    const unique=candidates=>candidates.length===1?candidates[0]:null;
    for(const entry of entries){
      const path=normalize(entry.path||entry.uri||entry.name),name=normalize(entry.name)||path.split('/').pop();
      if(/^https?:\/\//i.test(path)){missing++;continue;}
      let found=unique(tracks.filter(t=>entry.id===trackKey(t)&&(!name||normalize(t.file.name)===name)));
      if(!found&&entry.uri)found=unique(tracks.filter(t=>t.uri&&t.uri===entry.uri));
      if(!found&&path)found=unique(tracks.filter(t=>t.uri&&normalize(t.uri)===path));
      if(!found&&path)found=unique(tracks.filter(t=>normalize(t.file.webkitRelativePath||[t.folder,t.file.name].filter(Boolean).join('/'))===path));
      if(!found&&name)found=unique(tracks.filter(t=>normalize(t.file.name)===name&&(!entry.size||t.file.size===Number(entry.size))));
      if(!found&&entry.title&&entry.artist)found=unique(tracks.filter(t=>normalize(t.title)===normalize(entry.title)&&normalize(t.artist)===normalize(entry.artist)));
      if(found){if(!ids.includes(trackKey(found)))ids.push(trackKey(found));}else missing++;
    }
    if(entries.length&&!ids.length){status('Nessun brano della playlist trovato nella libreria');return false;}
    playlistIds=ids;savePlaylist();libraryView='playlist';libraryGroup=null;
    document.querySelectorAll('[data-library-view]').forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.libraryView==='playlist')));
    if(ids.length){pause();load(tracks.indexOf(playlistTracks()[0]));}else clearPlaylist();
    render();status('Playlist caricata · '+ids.length+' brani'+(missing?' · '+missing+' non trovati':''));return true;
  }catch{status('Impossibile caricare la playlist: file non valido');return false;}
}
window.dmPlaylistDocumentResult=(action,value)=>{if(action==='saved')status('Playlist salvata');else if(action==='loaded')loadPlaylistText(value);else if(action==='error')status(value||'Operazione playlist non riuscita');};
let nativeLibraryLoaded = !IS_ANDROID_APP;
let shuffle = false;
const playbackHistory = [];
let streamWanted = false, reconnectTimer = 0, playbackRequest = 0;
let liveStreamNeedsReset=false;
let androidStream = null;
function prepareLiveStream(){if(!androidStream&&IS_ANDROID_APP&&window.DMRecasterStream&&window.MediaSource&&MediaSource.isTypeSupported('audio/mpeg'))androidStream=new DMRecasterStream(audio,recasterPath('audio'),()=>reconnect());if(androidStream)androidStream.address=recasterPath('audio');}
const coverCache = new Map();
const DEFAULT_COVER = IS_IOS_APP?$('splash-screen').getAttribute('src'):'assets/cover.jpg';
if(IS_IOS_APP){$('cover').src=DEFAULT_COVER;$('cover').alt='DM Dance Music';}
const METADATA_APP_NAME = 'DM Audio Player by RobDJ';
const SINGLE_COVER_VERSION = 2;
try {localStorage.removeItem('dm-audd-token');} catch {}

audio.volume = 1;
const FILE_ACCESS_MESSAGE = 'Accesso alla musica non disponibile: premi Aggiungi brani per ripetere la scansione';
function durationSeconds(raw, unit = 's') {
  let value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (unit === 'ms') value /= 1000;
  while (value > 36000) value /= 1000;
  return value;
}
function fmtTime(raw) {const n = durationSeconds(raw);return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');}
const time = fmtTime;
function playlistTrackSeconds(track){
  const raw=track?.duration??0;
  if(typeof raw==='string'&&raw.includes(':')){const parts=raw.split(':').map(Number);return parts.every(n=>Number.isFinite(n)&&n>=0)?parts.reduce((sum,n)=>sum*60+n,0):0;}
  return durationSeconds(raw,track?.durationUnit||'s');
}
function playlistSummary(rows){
  const total=Math.max(0,Math.round(rows.reduce((sum,track)=>sum+playlistTrackSeconds(track),0))),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=String(total%60).padStart(2,'0');
  return rows.length+' brani · '+(hours?String(hours).padStart(2,'0')+':':'')+String(minutes).padStart(2,'0')+':'+seconds;
}
function updateLiveTrackTiming(data){
  const rows=Array.isArray(data.playlist)?data.playlist:[];
  let at=rows.findIndex(row=>row.current===true);
  if(at<0)at=rows.findIndex(row=>row.title===data.title&&(!data.artist||row.artist===data.artist));
  const key=[data.trackId||data.id||'',data.title||'',data.artist||'',at].join('|'),now=performance.now();
  const length=playlistTrackSeconds(data)||(at>=0?playlistTrackSeconds(rows[at]):0);
  let position=null;for(const field of ['position','elapsed','elapsedSeconds','positionSeconds','currentTime'])if(data[field]!==null&&data[field]!==undefined&&data[field]!==''&&Number.isFinite(Number(data[field]))){position=Math.max(0,Number(data[field]));break;}
  const stamp=data.trackStartedAt??data.trackStartTime;
  if(position===null&&stamp){let start=Number(stamp);if(Number.isFinite(start))start=start<1e12?start*1000:start;else start=Date.parse(stamp);if(Number.isFinite(start))position=Math.max(0,(Date.now()-start)/1000);}
  if(position===null)position=liveTrackTiming?.key===key?liveTrackTiming.position+Math.max(0,now-liveTrackTiming.updatedAt)/1000:0;
  liveTrackTiming={key,duration:length,position:length>0?Math.min(length,position):position,updatedAt:now};
  data.duration=length;
}
function liveTrackClock(){
  if(!isLiveMode()||!liveTrackTiming)return null;
  const native=window.DMEnhancements?.nativeSnapshot?.();
  if(native?.live&&native.duration>0)return native;
  const clock=liveTrackTiming,position=clock.position+Math.max(0,performance.now()-clock.updatedAt)/1000;
  return {position:clock.duration>0?Math.min(clock.duration,position):position,duration:clock.duration,playing:native?!!native.playing:!audio.paused&&!audio.ended,live:true};
}
window.dmLocalAccessChanged = (id, authorized, message) => {
  const track = tracks.find(item => item.id === id);
  if (!track) return;
  track.authorized = authorized;track.accessError = authorized ? '' : message || FILE_ACCESS_MESSAGE;
  render();if (presentation === track && !authorized) status(track.accessError);
};
function status(s) { const text = s === 'Riproduzione in corso' ? '' : s;$('status').textContent = text;$('status').title = text; }
function reportAudioError() {
  if(isLiveMode()){
    if(streamWanted&&audio.getAttribute('src'))status('Trasmettitore non raggiungibile · Verifica IP');
    return;
  }
  const code = audio.error?.code ?? 0;
  const kind = {1:'Riproduzione interrotta',2:'Errore di rete o lettura del file',3:'Decodifica audio non riuscita',4:'Audio non apribile: formato, percorso o permessi'}[code] || 'Errore audio';
  const detail = audio.error?.message?.trim() || 'Nessun dettaglio fornito dal sistema';
  let nativeDetail = '';
  if (IS_ANDROID_APP && typeof window.AndroidMedia?.localAudioError === 'function') {
    try {const source = new URL(audio.currentSrc || audio.src);
      if (source.pathname.startsWith('/local-audio/')) nativeDetail = AndroidMedia.localAudioError(decodeURIComponent(source.pathname.split('/').pop()));
    } catch {}
  }
  const current = mode === 'local' ? tracks[index] : null;
  const access = current?.authorized === false ? current.accessError || FILE_ACCESS_MESSAGE : nativeDetail;
  status((access ? access + ' · ' : '') + 'Audio · codice ' + code + ' · ' + kind + ': ' + detail);
}
function playIcon(playing) {
  $('play').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z') + '"/></svg>';
  $('play').setAttribute('aria-label', playing ? 'Pausa' : 'Riproduci');
}

function measureScrolling(element) {
  const text = element.firstElementChild;
  if (!text) return;
  const overflow = Math.max(0, text.scrollWidth - element.clientWidth);
  element.classList.toggle('is-scrolling', overflow > 1);
  element.style.setProperty('--scroll-distance', '-' + overflow + 'px');
  element.style.setProperty('--scroll-time', Math.max(9, overflow / 24 + 5) + 's');
}
function scrolling(id, value) {
  const element = $(id);
  if (element.dataset.text === value) return;
  element.dataset.text = value;
  element.hidden = !value;
  const span = document.createElement('span'); span.textContent = value;
  element.replaceChildren(span); element.title = value;
  requestAnimationFrame(() => measureScrolling(element));
}
const textObserver = new ResizeObserver(entries => entries.forEach(e => measureScrolling(e.target)));
for (const id of ['title', 'artist', 'credits']) { $(id).classList.add('scrolling-text'); textObserver.observe($(id)); }
let catalogTimer;
function publishCatalog() {
  if(!IS_ANDROID_APP || !nativeLibraryLoaded || !window.AndroidMedia || typeof AndroidMedia.catalog !== 'function')return;
  clearTimeout(catalogTimer);
  catalogTimer=setTimeout(()=>AndroidMedia.catalog(JSON.stringify(tracks.map(t=>({
    name:t.file.name,size:t.file.size,title:cleanTitle(t.title),artist:t.artist||'',author:t.author||'',album:t.album||'',
    genre:t.genre||'',folder:t.folder||t.file.webkitRelativePath?.split('/').slice(0,-1).join('/')||'',
    duration:Math.round(durationSeconds(t.duration)*1000),durationUnit:'ms'
  })))),250);
}

function render() {requestAnimationFrame(()=>window.DMEnhancements?.updateQuickActions?.());
  publishCatalog();syncAutoPlaylist();
  const list = $('tracks'); list.replaceChildren();
  const localLibrary = mode === 'local' || libraryView !== 'playlist';
  let items = localLibrary ? (libraryView === 'playlist' ? playlistTracks() : tracks) : liveTracks;
  const labels={playlist:'Playlist',tracks:'Brani',album:'Album',artist:'Artisti',genre:'Generi',folder:'Cartelle'};
  const caption=$('library-caption'),liveList=!localLibrary&&isLiveMode();
  caption.textContent=liveList?'Scaletta LIVE · '+playlistSummary(items):libraryView==='playlist'&&!libraryGroup?'Playlist · '+playlistSummary(items):libraryGroup||labels[libraryView]+' · '+items.length+' brani';
  caption.style.fontWeight=liveList||libraryView==='playlist'?'700':'';
  const tools=caption.closest('.library-tools');if(liveList)tools.style.setProperty('display','flex','important');else tools.style.removeProperty('display');
  $('library-clear').hidden = !localLibrary || libraryView !== 'playlist' || playlistIds.length === 0;
  $('playlist-save').hidden = !localLibrary || libraryView !== 'playlist' || playlistIds.length === 0;
  $('playlist-load').hidden = !localLibrary || libraryView !== 'playlist';
  if(!items.length)$('empty').textContent = localLibrary ? 'Nessun brano in questa libreria. Usa Aggiungi brani.' : 'In attesa della playlist di DM Recaster Pro.';
  $('library-back').hidden = libraryGroup === null;
  if (!['playlist', 'tracks'].includes(libraryView)) {
    const groups = new Map();
    for (const track of items) {
      const key = groupName(track);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(track);
    }
    if (libraryGroup === null) {
      $('empty').hidden = items.length > 0;
      for (const [name, members] of [...groups].sort(([a],[b]) => a.localeCompare(b, 'it'))) {
        const row = document.createElement('li'), button = document.createElement('button');
        const label = document.createElement('span'), count = document.createElement('small');
        row.className = 'library-group'; label.textContent = name;
        count.textContent = members.length + (members.length === 1 ? ' brano' : ' brani');
        button.append(label, count); button.onclick = () => {libraryGroup = name; render();};
        row.append(button); list.append(row);
      }
      return;
    }
    items = groups.get(libraryGroup) || [];
  }
  if (libraryView === 'tracks') items = [...items].sort((a,b) => (a.title || '').localeCompare(b.title || '', 'it'));
  $('empty').hidden = items.length > 0;
  items.forEach(t => {
    const i = tracks.indexOf(t);
    const li = document.createElement('li'), b = document.createElement('button');
    const image = document.createElement('img'), info = document.createElement('span');
    const title = document.createElement('span'), artist = document.createElement('small');
    li.className = (localLibrary ? mode === 'local' && i === index : t.current) ? 'active' : '';
    image.className = 'track-cover'; image.alt = ''; image.loading = 'lazy';
    image.src = t.coverUrl || t.thumbnailUrl || t.localCoverUrl || (mode === 'stream' && t.current ? streamTrack?.coverUrl : '') || DEFAULT_COVER;
    image.onerror = () => {image.onerror = null; image.src = DEFAULT_COVER;};
    info.className = 'track-info'; title.textContent = t.title || t.file?.name || 'Traccia senza titolo';
    artist.textContent = [t.artist, (t.author || t.composer) ? 'Autore: ' + (t.author || t.composer) : ''].filter(Boolean).join(' · ') || 'Autore/compositore non disponibile';
    if (t.authorized === false) {li.classList.add('track-unavailable');artist.textContent = t.accessError || FILE_ACCESS_MESSAGE;}
    info.append(title, artist); b.append(image, info); b.className = 'track-select';
    b.title = [title.textContent, artist.textContent].filter(Boolean).join(' — ');
    if (localLibrary) b.onclick = () => {if(mode !== 'local')setMode('local');load(i,true);}; else b.disabled = true;
    const duration = document.createElement('span'); duration.className = 'track-duration';
    duration.textContent = Number.isFinite(t.duration) ? time(t.duration) : '—:—';
    duration.title = 'Durata';
    const remove = document.createElement('button'); remove.className = 'track-remove';
    remove.setAttribute('aria-label', 'Rimuovi ' + title.textContent);
    remove.title = localLibrary ? 'Rimuovi dalla playlist' : 'La playlist streaming è gestita da DM Recaster Pro';
    remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>';
    if(libraryView !== 'playlist' && localLibrary){remove.classList.add('track-add');remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>';remove.title='Aggiungi alla playlist';remove.setAttribute('aria-label','Aggiungi alla playlist '+title.textContent);remove.disabled=playlistIds.includes(trackKey(t));remove.onclick=()=>addToPlaylist(t);}
    else {remove.disabled=!localLibrary;remove.onclick=()=>{playlistIds=playlistIds.filter(id=>id!==trackKey(t));savePlaylist();render();};}
    li.append(b, duration, remove);
    if(localLibrary){const hide=document.createElement('button');hide.type='button';hide.className='track-hide';hide.setAttribute('aria-label','Nascondi dall’app '+title.textContent+' senza cancellare il file');hide.title='Nascondi dall’app · il file resta sul dispositivo';hide.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';hide.onclick=event=>{event.stopPropagation();hideTrackFromApp(t);};li.classList.add('has-hide-track');li.append(hide);}
    list.append(li);
  });
}
function groupName(track) {
  const unknown = {album:'Album non disponibile', artist:'Artista non disponibile', genre:'Genere non disponibile', folder:'Cartella non disponibile'};
  if (libraryView === 'folder') {
    if(track.folder)return track.folder;
    const path = track.file?.webkitRelativePath || '';
    return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : unknown.folder;
  }
  return String(track[libraryView] || '').trim() || unknown[libraryView];
}
document.querySelectorAll('[data-library-view]').forEach(button => {
  button.onclick = () => {
    libraryView = button.dataset.libraryView; libraryGroup = null;
    document.querySelectorAll('[data-library-view]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
    render();
    if(libraryView==='folder')importMusic();
  };
});
$('library-back').onclick = () => {libraryGroup = null; render();};
$('playlist-save').onclick=exportPlaylist;
$('playlist-load').onclick=()=>{if(IS_ANDROID_APP&&window.AndroidMedia?.importPlaylist)AndroidMedia.importPlaylist();else $('playlist-file').click();};
$('playlist-file').onchange=event=>{const file=event.target.files[0];event.target.value='';if(!file)return;if(file.size>2*1024*1024){status('Playlist troppo grande');return;}const reader=new FileReader();reader.onload=()=>loadPlaylistText(reader.result);reader.onerror=()=>status('Impossibile leggere la playlist');reader.readAsText(file,'UTF-8');};
function openClearDialog(){const dialog=$('clear-playlist-dialog');if(dialog.showModal)dialog.showModal();else {dialog.setAttribute('open','');dialog.open=true;document.body.classList.add('dialog-open');$('clear-playlist-cancel').focus();}}
function closeClearDialog(){const dialog=$('clear-playlist-dialog');if(dialog.close)dialog.close();else {dialog.removeAttribute('open');dialog.open=false;}document.body.classList.remove('dialog-open');}
$('library-clear').onclick = () => {if (playlistIds.length) openClearDialog();};
$('clear-playlist-cancel').onclick = closeClearDialog;
$('clear-playlist-confirm').onclick = () => {
  if (!$('clear-playlist-dialog').open) return;
  closeClearDialog();clearPlaylist();
};
function clearPlaylist() {
  stop();playlistIds=[];savePlaylist();index=-1;playbackHistory.length=0;
  audio.removeAttribute('src');audio.load();resetInfo();scrolling('title','Nessun brano');scrolling('artist','');status('');
  $('duration').textContent='0:00';$('elapsed').textContent='0:00';$('seek').value=0;render();
}

document.querySelector('.library-tabs a').onclick = event => {
  if(IS_ANDROID_APP && window.AndroidMedia && typeof AndroidMedia.openYouTube === 'function') {
    event.preventDefault();AndroidMedia.openYouTube();
  }
};
function removeTrack(track) {
  const removed = tracks.indexOf(track); if (removed < 0) return;
  const current = removed === index, playing = !audio.paused;
  tracks.splice(removed, 1);
  if (current) {
    if (tracks.length) load(Math.min(removed, tracks.length - 1), playing);
    else {
      pause(); audio.removeAttribute('src'); audio.load(); index = -1; resetInfo();
      scrolling('title', ''); scrolling('artist', ''); status('');
    }
  } else if (removed < index) index--;
  if(IS_IOS_APP)DMIOS.removeTrack(track.file).catch(()=>status('Impossibile rimuovere il file salvato'));
  URL.revokeObjectURL(track.url);
  if (track.coverUrl) URL.revokeObjectURL(track.coverUrl);
  render();
}
function coverCredit(text, url = '') {
  const element = $('cover-credit'); element.textContent = text;
  if (url) element.href = url; else element.removeAttribute('href');
}
function mediaInfo(track) {
  if(window.DMEnhancements?.nativeActive)return;
  if (IS_ANDROID_APP && window.AndroidMedia) {
    AndroidMedia.metadata(JSON.stringify({id: mediaId(track), title: track.title || 'DM Player',
      artist: track.artist || '', author: track.author || track.composer || '', album: METADATA_APP_NAME,
      network:mode==='stream',duration:isLiveMode()?Math.round((liveTrackTiming?.duration||playlistTrackSeconds(track))*1000):Number.isFinite(audio.duration)?Math.round(audio.duration*1000):Number.isFinite(track.duration)?Math.round(track.duration*1000):0,live:isLiveMode()}));
    publishArtwork();
  } else if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    try {navigator.mediaSession.metadata = new MediaMetadata({title: track.title || 'DM Player',
      artist: track.artist || track.author || '', album: METADATA_APP_NAME,
      artwork: [{src: new URL(track.coverUrl || track.thumbnailUrl || DEFAULT_COVER, location.href).href}]} );} catch {}
    if(IS_IOS_APP)syncIOSMediaSession();
  }
}
function mediaId(track) {return track.url || [mode,track.title,track.artist].join('|');}
function publishArtwork() {
  if (!IS_ANDROID_APP || !window.AndroidMedia || !presentation) return;
  const image = $('cover'); if (!image.complete || !image.naturalWidth) return;
  try {
    const canvas = document.createElement('canvas');canvas.width=canvas.height=300;
    const context=canvas.getContext('2d');context.fillStyle='#090e18';context.fillRect(0,0,300,300);
    const scale=Math.min(300/image.naturalWidth,300/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    context.drawImage(image,(300-width)/2,(300-height)/2,width,height);
    AndroidMedia.artwork(mediaId(presentation),canvas.toDataURL('image/jpeg',.85).split(',')[1]);
  } catch {
    if (typeof window.AndroidMedia?.artworkUrl === 'function') AndroidMedia.artworkUrl(mediaId(presentation),image.src);
  }
}
let lastMediaState = 'stopped', lastMediaPosition = 0;
function mediaState(state) {
  if(window.DMEnhancements?.nativeActive)return;
  lastMediaState=state;
  if(IS_IOS_APP)syncIOSMediaSession();
  if (IS_ANDROID_APP && typeof window.AndroidMedia?.playback==='function') AndroidMedia.playback(JSON.stringify({state,
    position:Math.round((isLiveMode()?(liveTrackClock()?.position||0):(Number.isFinite(audio.currentTime)?audio.currentTime:0))*1000)}));
}
$('cover').addEventListener('load',publishArtwork);
let backdropChange=0,backdropSource='';
async function updateBackdrop() {
  if(mode==='stream'&&!isOnlinePlayback())return;
  const backdrop=$('app-backdrop'),source=$('cover').currentSrc||$('cover').src;
  if(backdropSource===source)return;
  backdropSource=source;const token=++backdropChange;
  const preload=new Image();preload.src=source;
  try{await DMCompat.decodeImage(preload);}catch{if(token===backdropChange)backdropSource='';return;}
  if(token!==backdropChange||(mode==='stream'&&!isOnlinePlayback()))return;
  const previous=$('app-backdrop-previous');
  previous.style.transition='none';backdrop.style.transition='none';
  previous.src=backdrop.currentSrc||backdrop.src;
  previous.style.opacity='.48';backdrop.style.opacity='0';backdrop.src=source;
  void previous.offsetWidth;
  previous.style.transition='';backdrop.style.transition='';
  requestAnimationFrame(()=>{if(token===backdropChange){backdrop.style.opacity='.48';previous.style.opacity='0';}});
}
$('app-backdrop').onerror=()=>{if(!$('app-backdrop').src.endsWith('/assets/cover.jpg'))$('app-backdrop').src=DEFAULT_COVER;};
$('cover').addEventListener('load',()=>{if(presentation)updateBackdrop();});
let directCoverQueue = Promise.resolve(), nextCoverRequest = 0;
let nativeMetadataRequest = 0;
const nativeMetadataJobs = new Map();
window.dmOnlineMetadataResult = (id, result) => {
  const job = nativeMetadataJobs.get(String(id));
  if (!job) return;
  clearTimeout(job.timeout); nativeMetadataJobs.delete(String(id));
  job.resolve(result);
};
function fetchNativeMetadata(track) {
  return new Promise((resolve,reject) => {
    const id = String(++nativeMetadataRequest);
    const timeout = setTimeout(() => {nativeMetadataJobs.delete(id);reject(Error('Ricerca nativa scaduta'));},300000);
    nativeMetadataJobs.set(id,{resolve,timeout});
    try {AndroidMedia.lookupOnlineMetadata(searchTitle(track.title),track.artist || '',id,
      track.id || AndroidMedia.trackId?.(track.file.name,track.file.size) || '');}
    catch(error) {clearTimeout(timeout);nativeMetadataJobs.delete(id);reject(error);}
  });
}
function fetchCoverDirect(track) {
  track = {...track,title:searchTitle(track.title)};
  const job = directCoverQueue.catch(() => {}).then(async () => {
    const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '')
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const quote = value => '"' + String(value).replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, ' ').trim() + '"';
    async function search(expression) {
      const delay = Math.max(0, nextCoverRequest - Date.now());
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      nextCoverRequest = Date.now() + 1100;
      const query = new URLSearchParams({fmt: 'json', limit: '25', query: expression});
      const response = await DMCompat.fetchWithTimeout('https://musicbrainz.org/ws/2/recording/?' + query,
        {headers: {Accept: 'application/json', 'User-Agent': 'DMPlayer/0.1.29 (https://www.youtube.com/@DanceMusicRobDJ)'}},10000);
      if (!response.ok) throw Error('MusicBrainz non disponibile');
      return response.json();
    }
    let result = await search('recording:' + quote(track.title) + (track.artist ? ' AND artist:' + quote(track.artist) : ''));
    if (!track.artist && !result.recordings?.length) result = await search(track.title);
    const artist = record => (record['artist-credit'] || [])
      .map(item => (item.name || item.artist?.name || '') + (item.joinphrase || '')).join('');
    const records = (result.recordings || []).filter(record => normalize(record.title) === normalize(track.title) &&
      (!track.artist || normalize(artist(record)) === normalize(track.artist)));
    if (!track.artist && new Set(records.map(record => normalize(artist(record)))).size !== 1) return {found: false};
    const resolvedArtist = !track.artist && records.length ? artist(records[0]) : '';
    const releases = [...new Map(records.flatMap(record => record.releases || [])
      .filter(release => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(release.id))
      .map(release => [release.id, release])).values()]
      .sort((a,b) => Number(normalize(b.title) === normalize(track.album)) - Number(normalize(a.title) === normalize(track.album)));
    for (const release of releases.slice(0,3)) {
      let art;
      try {art = await DMCompat.fetchWithTimeout('https://coverartarchive.org/release/' + release.id + '/front-500',{},10000);} catch {continue;}
      if (art.body) await art.body.cancel().catch(() => {});
      if (art.status === 404) continue;
      if (!art.ok) continue;
      const url = new URL(art.url);
      if (url.protocol !== 'https:') throw Error('Copertina non valida');
      return {found: true, artist: resolvedArtist, url: url.href, source: 'Cover Art Archive · MusicBrainz',
        sourceUrl: 'https://musicbrainz.org/release/' + release.id};
    }
    return {found: false, artist: resolvedArtist};
  });
  directCoverQueue = job;
  return job;
}
async function onlineCover(track, token) {
  if (mode === 'local') track.title = cleanTitle(track.title);
  if (!track.title || presentation !== track || token !== coverEpoch) return;
  const replaceSavedCover = track.onlineCoverCached && (track.coverSearchVersion || 0) < SINGLE_COVER_VERSION;
  const queryTitle = searchTitle(track.title);
  const key = JSON.stringify([queryTitle, track.artist || '', track.album || '', track.duration || 0,
    IS_ANDROID_APP ? track.id || [track.file?.name,track.file?.size].join('|') : '']);
  coverCredit('Ricerca copertina online…');
  let job = coverCache.get(key);
  if (!job) {
    const query = new URLSearchParams({title: queryTitle, artist: track.artist || '', album: track.album || ''});
    job = IS_IOS_APP ? DMIOS.lookupCover(track) : IS_ANDROID_APP && typeof window.AndroidMedia?.lookupOnlineMetadata === 'function' ? fetchNativeMetadata(track) : IS_ANDROID_APP ? fetchCoverDirect(track) :
      DMCompat.fetchWithTimeout('/api/cover?' + query, {},45000)
        .then(async r => {if (!r.ok) throw Error(); return r.json();})
        .catch(() => fetchCoverDirect(track));
    coverCache.set(key, job);
    while (coverCache.size > 256) coverCache.delete(coverCache.keys().next().value);
    job.catch(() => coverCache.delete(key));
  }
  try {
    const result = await job;
    if (presentation !== track || token !== coverEpoch) return;
    if (!track.artist && result.artist) {
      track.artist = result.artist;
      scrolling('artist', track.artist); mediaInfo(track); render();
    }
    if (result.album && (!track.album || replaceSavedCover)) {track.album = result.album;render();}
    if (result.found) track.metadataEnriched = true;
    if (track.coverUrl && !replaceSavedCover) return;
    if (!result.found) {coverCredit('Nessuna copertina trovata'); return;}
    const data = result.coverDataUrl;
    if (data && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data)) throw Error('Copertina non valida');
    const url = data ? null : new URL(result.url);
    if (url && url.protocol !== 'https:') throw Error();
    $('cover').onerror = () => {
      if (token !== coverEpoch) return;
      $('cover').onerror = null; $('cover').src = DEFAULT_COVER;
      coverCredit('Copertina online non disponibile');
    };
    const cover = data || url.href;
    $('cover').src = cover; coverCredit(result.source, result.sourceUrl);
    track.thumbnailUrl = cover; render();
    if(IS_IOS_APP)DMIOS.saveTrack(track).catch(()=>{});
    if (result.coverDataUrl) {
      track.coverUrl = cover;track.localCoverChecked = true;track.onlineCoverCached = true;
      track.coverSearchVersion = result.coverSearchVersion || 0;track.coverKind = result.coverKind || '';
    }
  } catch {
    if (presentation === track && token === coverEpoch) coverCredit('Ricerca online non disponibile');
  }
}
function showLiveCover(track){
  const image=$('cover'),cube=$('streaming-artwork'),artist=track.artist||track.author||'',key=[artist,track.title||''].join(' - ').toLowerCase();
  let artwork=String(track.artwork||'').trim();
  try{const source=new URL(artwork,recasterBase);source.searchParams.delete('t');if(artwork)artwork=source.href;}catch{}
  let state=liveArtworkState;
  const same=state&&state.key===key&&state.artwork===artwork;
  if(same&&state.status==='ready'){
    state.track=track;state.epoch=epoch;track.coverUrl=state.url;
    if(image.getAttribute('src')===state.url&&image.complete&&image.naturalWidth>0){document.body.classList.add('live-cover-ready');cube.hidden=true;coverCredit(state.source);return;}
  }else if(same&&(state.status==='pending'||state.status==='failed')&&state.epoch===epoch){state.track=track;return;}
  else{clearTimeout(state?.imageTimer);state={key,artwork,track,epoch,status:'pending',url:'',source:'DM Recaster Pro',onlineTries:0,rejected:new Set()};liveArtworkState=state;}
  const current=()=>isLiveMode()&&liveArtworkState===state&&state.epoch===epoch;
  const waiting=()=>{if(!current())return;clearTimeout(state.imageTimer);document.body.classList.remove('live-cover-ready');cube.hidden=false;image.onerror=image.onload=null;image.removeAttribute('src');};
  function display(url,source,online=false,original=url){
    if(!current())return;
    let address;try{address=new URL(url,location.href).href;}catch{search();return;}state.url=address;state.source=source;
    image.onload=()=>{if(!current()||image.getAttribute('src')!==address||!image.naturalWidth)return;clearTimeout(state.imageTimer);state.status='ready';state.track.coverUrl=address;image.onload=image.onerror=null;document.body.classList.add('live-cover-ready');cube.hidden=true;coverCredit(source);updateBackdrop();mediaInfo(state.track);syncAutoSources(false);};
    image.onerror=()=>{if(!current()||image.getAttribute('src')!==address)return;waiting();if(online){state.rejected.add(original);window.DMOnlineCatalog?.forgetLiveCover?.(artist,track.title);if(state.onlineTries>=3){state.status='failed';coverCredit('DM Recaster Pro');return;}}search();};
    const failed=image.onerror;clearTimeout(state.imageTimer);state.imageTimer=setTimeout(failed,12000);
    image.crossOrigin='anonymous';image.alt='Copertina di '+(track.title||'DM Recaster Pro');image.src=address;
  }
  async function search(){
    if(!current())return;
    if(!state.track.title||!artist){state.status='failed';return;}
    state.status='pending';state.onlineTries++;coverCredit('Ricerca copertina della diretta…');
    try{const catalog=await requireOnlineCatalog();const result=await catalog.lookupLiveCover(artist,state.track.title,{exclude:[...state.rejected]});if(!current())return;if(result)display(onlineUrl(result.url),result.source,true,result.url);else{state.status='failed';coverCredit('DM Recaster Pro');}}
    catch{if(current()){state.status='failed';coverCredit('DM Recaster Pro');}}
  }
  const cached=state.status==='ready'?state.url:'';waiting();state.status='pending';
  if(cached)display(cached,state.source);else if(artwork)display(track.coverUrl||artwork,'DM Recaster Pro');else search();
}
function showCover(track) {
  if(isLiveMode()){coverEpoch++;showLiveCover(track);return;}
  if(mode==='stream'){coverEpoch++;$('cover').onerror=()=>{if(isLiveMode()){document.body.classList.remove('live-ready');$('streaming-artwork').hidden=false;}$('cover').onerror=null;$('cover').src=DEFAULT_COVER;};$('cover').crossOrigin='anonymous';$('cover').src=track.coverUrl||DEFAULT_COVER;coverCredit(isLiveMode()?'DM Recaster Pro':track.source||'');return;}
  const token = ++coverEpoch;
  $('cover').onerror = null; $('cover').src = DEFAULT_COVER;
  $('cover').alt = 'Copertina di ' + (track.title || 'DM Player');
  if (mode === 'local' && track.authorized === false) {coverCredit('File da riautorizzare');return;}
  if (track.tagStatus === 'pending') {coverCredit('Lettura copertina dal file…'); return;}
  if (IS_ANDROID_APP && !track.coverUrl && track.localCoverUrl && !track.localCoverChecked) {
    coverCredit('Verifica copertina del file…');
    fetch(track.localCoverUrl,{cache:'no-store'}).then(async response => {
      if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('image/')) return;
      const blob = await response.blob();
      if (!blob.size) return;
      // Decode before labelling the image as embedded artwork.
      const bitmap = await createImageBitmap(blob); bitmap.close();
      track.coverUrl = URL.createObjectURL(blob);
    }).catch(() => {}).finally(() => {
      track.localCoverChecked = true;
      if (presentation === track && token === coverEpoch) showCover(track);
    });
    return;
  }
  if (track.coverUrl) {
    coverCredit(mode === 'stream' ? 'Copertina da DM Recaster Pro' : track.onlineCoverCached ?
      (track.coverKind === 'single' ? 'Copertina del singolo' : 'Copertina salvata') : track.recognized ? 'Copertina salvata' : 'Copertina del file audio');
    $('cover').onerror = () => {
      if (token !== coverEpoch) return;
      $('cover').onerror = null; $('cover').src = DEFAULT_COVER;
      track.coverUrl = '';
      onlineCover(track, token);
    };
    $('cover').src = track.coverUrl;
    if (!track.artist || (track.onlineCoverCached && !track.singleCoverChecked && (track.coverSearchVersion || 0) < SINGLE_COVER_VERSION)) {
      track.singleCoverChecked = true;onlineCover(track, token);
    }
  } else onlineCover(track, token);
}
function present(track) {
  if (IS_ANDROID_APP && mode === 'local' && presentation !== track && window.matchMedia('(orientation: portrait)').matches) {
    audioVisualizer.mode = 0;audioVisualizer.updateMode();
  }
  if (mode === 'local') track.title = cleanTitle(track.title);
  presentation = track;
  scrolling('title', track.title || (mode === 'stream' ? 'Diretta DM Recaster Pro' : 'Traccia senza titolo'));
  scrolling('artist', track.artist || (mode === 'stream' ? track.broadcastName || 'DM Recaster Pro' : 'Artista non disponibile'));
  scrolling('credits', [track.author ? 'Autore: ' + track.author : '', METADATA_APP_NAME, track.genre, track.year,
    track.bpm ? track.bpm + ' BPM' : '',isLiveMode()?track.broadcastName||'':''].filter(Boolean).join(' · '));
  showCover(track); mediaInfo(track);
}
function resetInfo() {
  if(IS_IOS_APP){$('cover').hidden=false;$('cover').style.visibility='visible';}
  presentation = null; coverEpoch++; $('cover').onerror = null; $('cover').src = DEFAULT_COVER;
  coverCredit(''); scrolling('credits', ''); $('elapsed').textContent = '0:00';
  $('duration').textContent = isLiveMode() ? 'LIVE' : '0:00'; $('seek').value = 0;
}
function load(i, start = false, remember = true, resumePosition = null) {
  window.DMEnhancements?.releaseNativePlayback?.();
  if (!tracks.length) return;
  persistPlaybackPosition(true);
  loadedTrackKey='';pendingResume=null;
  const next = (i + tracks.length) % tracks.length;
  if (remember && tracks[index] && next !== index) {
    playbackHistory.push(tracks[index]);
    if (playbackHistory.length > 200) playbackHistory.shift();
  }
  index = next;syncAutoPlaylist();
  if(resumePosition!==null)pendingResume={key:trackKey(tracks[index]),position:resumePosition};
  if (tracks[index].authorized === false) {
    pause();audio.removeAttribute('src');audio.load();resetInfo();present(tracks[index]);render();
    status(tracks[index].accessError || FILE_ACCESS_MESSAGE);return;
  }
  audio.preload='metadata';audio.src = tracks[index].url; resetInfo(); present(tracks[index]); render();
  if (start) play();
}
function nextTrack() {
  if(window.DMEnhancements?.nativeActive){DMEnhancements.nativeCommand('next');return;}
  if(isOnlinePlayback()){stepOnline(1);return;}
  if (mode !== 'local' || !tracks.length) return;
  const queue=libraryView === 'playlist' && playlistIds.includes(trackKey(tracks[index])) ? playlistTracks() : tracks;
  const position=queue.indexOf(tracks[index]);
  const next=shuffle && queue.length>1 ? (position+1+Math.floor(Math.random()*(queue.length-1)))%queue.length : (position+1)%queue.length;
  load(tracks.indexOf(queue[next]),true);
}
function previousTrack() {
  if(window.DMEnhancements?.nativeActive){DMEnhancements.nativeCommand('previous');return;}
  if(isOnlinePlayback()){stepOnline(-1);return;}
  if (mode !== 'local' || !tracks.length) return;
  while (playbackHistory.length) {
    const previous = tracks.indexOf(playbackHistory.pop());
    if (previous >= 0 && previous !== index) {load(previous, true, false); return;}
  }
  load(index - 1, true, false);
}
async function play() {
  if(IS_IOS_APP)audio.crossOrigin='anonymous';
  audioVisualizer.allowPlayback();audio.autoplay=false;audio.muted=false;audio.volume=1;
  if(mode==='local'&&tracks[index]&&!audio.getAttribute('src'))audio.src=tracks[index].url;
  if(window.DMEnhancements?.nativeActive){DMEnhancements.nativeCommand('play');return;}
  if(IS_ANDROID_APP&&document.hidden&&window.DMEnhancements?.requestBackgroundPlayback?.())return;
  if(mode === 'local' && index<0){if(tracks.length)load(tracks.indexOf(playlistTracks()[0] || tracks[0]));else {importMusic();return;}}
  if (mode === 'local' && tracks[index]?.authorized === false) {status(tracks[index].accessError || FILE_ACCESS_MESSAGE);return;}
  clearTimeout(reconnectTimer);
  const request = ++playbackRequest, token = epoch;
  if(mode==='stream'&&!isLiveMode()&&!isOnlinePlayback())return;
  if(isOnlinePlayback()&&(!audio.getAttribute('src')||audio.error)){try{audio.preload='auto';audio.src=onlineAudioUrl(onlineCurrent.url);}catch(e){status(e.message);return;}}
  if(isLiveMode()){
    // Same native transport and startup order as v0.1.66: no direct LAN fetch or pre-buffer wait.
    if(IS_IOS_APP){audio.crossOrigin='anonymous';audioVisualizer.liveAnalysisUrl=new URL('/',normalizeLiveBaseUrl(recasterBase)).href;}
    prepareLiveStream();streamWanted=true;audio.preload='auto';
    if(liveStreamNeedsReset||!audio.getAttribute('src')||audio.error||audio.ended){
      liveStreamNeedsReset=false;
      if(androidStream)androidStream.start();else audio.src=recasterPath('audio');
    }
    status('Connessione a DM Recaster Pro…');
  }
  try {
    // Resume analysis in parallel; the audio element starts immediately in the Play gesture.
    audioVisualizer.prepare().catch(()=>{audioVisualizer.unavailable=true;audioVisualizer.updateMode();});
    await audio.play();
  } catch (error) {
    if (request !== playbackRequest || token !== epoch || error.name === 'AbortError') return;
    if (error.name === 'NotAllowedError') {
      streamWanted = false;
      status('Premi Play per avviare l’audio sul dispositivo'); return;
    }
    if (audio.error) {reconnect();reportAudioError();return;}
    status(isLiveMode() ? 'Trasmettitore non raggiungibile · Verifica IP' : isOnlinePlayback()?'Brano online non disponibile. Riprova o scegli un altro brano.':'Impossibile riprodurre questo file audio.');
    reconnect();
  }
}
function reconnect(delay = 3000) {
  if (!isLiveMode() || !streamWanted) return;
  clearTimeout(reconnectTimer);
  status('Ricerca DM Recaster Pro · nuovo tentativo di connessione…');
  reconnectTimer = setTimeout(() => {
    if (!isLiveMode() || !streamWanted) return;
    liveStreamNeedsReset=true;play();
  }, delay);
}
function pause() {
  if(window.DMEnhancements?.nativeActive&&!DMEnhancements.syncing)DMEnhancements.nativeCommand('pause');audioVisualizer.suspendProcessing();
  streamWanted = false; playbackRequest++; clearTimeout(reconnectTimer); audio.pause();
  if (isLiveMode() && androidStream) {
    androidStream.stop(); audio.removeAttribute('src'); audio.load();
  }
}
function silenceAllPlayback(){
  liveStreamNeedsReset=false;
  audioVisualizer.silenceOutput();streamWanted=false;playbackRequest++;clearTimeout(reconnectTimer);clearInterval(timer);epoch++;
  for(const element of document.querySelectorAll('audio,video')){element.autoplay=false;element.volume=0;element.muted=true;element.pause();element.removeAttribute('src');element.load();}
  if(androidStream)androidStream.stop();
  window.DMEnhancements?.releaseNativePlayback?.();
  if(!window.DMEnhancements?.syncing)window.AndroidMedia?.nativePlaybackCommand?.('stop',0);
  if(IS_IOS_APP){closeIOSYouTubeBridge();window.webkit?.messageHandlers?.dmYouTubePlayer?.postMessage({action:'close'});}window.AndroidMedia?.closeYouTubePlayer?.();window.AndroidMedia?.closeYouTubeBrowser?.();
  playIcon(false);mediaState('stopped');
}
function stop() {
  silenceAllPlayback();pendingResume=null;
  $('elapsed').textContent='0:00';$('seek').value=0;
  window.dispatchEvent(new Event('dm-native-position'));
  status('Riproduzione fermata');
  if(isLiveMode())startLiveMetadataPolling();
}
function startLiveMetadataPolling(){
  clearInterval(timer);timer=0;
  if(!isLiveMode())return;
  recasterBase=normalizeLiveBaseUrl(getLiveUrl());if($('recaster-url'))$('recaster-url').value=recasterBase;
  const generation=++liveMetadataGeneration,token=epoch;
  metadata(token,generation,true);
  const interval=setInterval(()=>{if(!isLiveMode()||generation!==liveMetadataGeneration||token!==epoch){clearInterval(interval);if(timer===interval)timer=0;return;}metadata(token,generation);},2000);timer=interval;
}
function resumeLiveMetadata(){if(isLiveMode()&&!document.hidden)startLiveMetadataPolling();}
document.addEventListener('visibilitychange',resumeLiveMetadata);
window.addEventListener('dm:app-resumed',resumeLiveMetadata);
window.addEventListener('load',resumeLiveMetadata);
async function fetchIOSMetadata(url){
  const http=window.Capacitor?.Plugins?.CapacitorHttp;
  if(typeof http?.request==='function'){
    const res=await http.request({url,method:'GET',headers:{Accept:'application/json'},connectTimeout:6000,readTimeout:10000});
    if(res.status<200||res.status>=300)throw Error('HTTP '+res.status);
    return typeof res.data==='string'?JSON.parse(res.data):res.data;
  }
  if(window.DMOnlineCatalog?.nativeHttpGet)return window.DMOnlineCatalog.nativeHttpGet(url,{Accept:'application/json'});
  if(window.DMIOS?.json)return window.DMIOS.json(url);
  const response=await DMCompat.fetchWithTimeout(url,{cache:'no-store'},10000);
  if(!response.ok)throw Error('HTTP '+response.status);return response.json();
}
async function metadata(token,generation=liveMetadataGeneration,force=false) {
  if(!isLiveMode()||token!==epoch||generation!==liveMetadataGeneration)return;
  if(!force&&liveMetadataPending?.generation===generation&&liveMetadataPending.token===token)return;
  const request=++liveMetadataSequence,base=recasterBase,stamp=Date.now();liveMetadataPending={request,token,generation};
  const current=()=>request===liveMetadataSequence&&token===epoch&&generation===liveMetadataGeneration&&base===recasterBase&&isLiveMode();
  try {
    const direct=new URL('/metadata',normalizeLiveBaseUrl(base));direct.searchParams.set('t',String(stamp));
    // Android always requests metadata through its native same-origin bridge, even before Play.
    const endpoint=IS_IOS_APP?direct:new URL(recasterPath('metadata'),location.href);endpoint.searchParams.set('t',String(stamp));
    const m=IS_IOS_APP?await fetchIOSMetadata(endpoint.href):await (async()=>{
      const response=await DMCompat.fetchWithTimeout(endpoint.href,{cache:'no-store'},6000);if(!response.ok)throw Error();return response.json();
    })();
    if(!m||typeof m!=='object'||Array.isArray(m))throw Error('Metadati LIVE non validi');
    if(!current())return;
    updateLiveTrackTiming(m);
    if(IS_IOS_APP)audioVisualizer.liveAnalysisUrl=new URL('/',normalizeLiveBaseUrl(base)).href;
    const signature = JSON.stringify([m.title,m.artist,m.author,m.album,m.genre,m.year,m.bpm,m.artwork,m.broadcastName,liveTrackTiming.key,liveTrackTiming.duration]);
    if (force || signature !== streamSignature || !document.body.classList.contains('live-ready')) {
      streamSignature = signature;
      let image=recasterPath('cover');
      if(m.artwork){try{const artwork=new URL(m.artwork,base);if(artwork.origin!==new URL(base).origin&&['http:','https:'].includes(artwork.protocol))image=IS_ANDROID_APP?onlineUrl(artwork.href):artwork.href;}catch{}}
      const cover=new URL(image,location.href);cover.searchParams.set('t',String(stamp));
      streamTrack={...m,coverUrl:m.artwork?cover.href:''};document.body.classList.add('live-ready');present(streamTrack);
    }
    liveTracks = Array.isArray(m.playlist) ? m.playlist : []; render();syncAutoSources(false);mediaState(lastMediaState);
    if (audio.paused && !streamWanted && lastMediaState !== 'paused') status('DM Recaster Pro collegato · premi Play per ascoltare');
  } catch {
    if (current()) {
      if (audio.paused || audio.readyState < 3) status('Trasmettitore non raggiungibile · Verifica IP');
      streamSignature = ''; streamTrack = null;if(!audio.paused&&audio.readyState>=3)return;liveArtworkState=null;document.body.classList.remove('live-ready','live-cover-ready');$('streaming-artwork').hidden=false;resetInfo();
      scrolling('title', 'In attesa della diretta'); scrolling('artist', 'DM Recaster Pro');
      liveTracks = []; render();
    }
  } finally {if(liveMetadataPending?.request===request)liveMetadataPending=null;}
}
function setMode(next) {
  if(next!=='local'&&next!=='stream')return;
  if (mode === next) {
    if(next==='stream'&&isLiveMode())startLiveMetadataPolling();
    return;
  }
  if(mode==='local'){
    persistPlaybackPosition(true);
    const track=tracks[index];
    localPageState={key:track?trackKey(track):'',position:pendingResume?.position??(Number.isFinite(audio.currentTime)?audio.currentTime:0),view:libraryView,group:libraryGroup};
  }
  silenceAllPlayback();
  if (androidStream) androidStream.stop();epoch++;clearInterval(timer);loadedTrackKey='';pendingResume=null;
  audio.removeAttribute('src');audio.load();mode=next;libraryGroup=null;backdropChange++;backdropSource='';
  document.body.classList.toggle('streaming', mode === 'stream');
  setStreamingSection('live',false);
  $('streaming-artwork').hidden=mode!=='stream';
  const playlist=$('playlist-panel'),visual=$('visual-panel');
  playlist.hidden=true;playlist.style.display='none';visual.hidden=false;visual.style.display='block';visual.tabIndex=mode==='stream'?-1:0;
  document.body.classList.remove('playlist-open');$('playlist-toggle').setAttribute('aria-expanded','false');$('playlist-toggle').setAttribute('aria-label','Mostra playlist');$('playlist-toggle').title='Mostra playlist';
  if(mode==='stream'){libraryView='playlist';visual.setAttribute('aria-label','DM Audio Streaming · DM Dance Music');}
  else{libraryView=localPageState?.view||'playlist';libraryGroup=localPageState?.group??null;audioVisualizer.mode=0;audioVisualizer.updateMode();}
  document.querySelectorAll('[data-library-view]').forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.libraryView===libraryView)));
  $('local').setAttribute('aria-pressed', mode === 'local'); $('stream')?.setAttribute('aria-pressed', mode === 'stream');
  for (const id of ['prev', 'next', 'seek', 'playback-mode']) $(id).disabled = mode === 'stream';
  $('empty').textContent = mode === 'local' ? 'Aggiungi i brani dal tuo dispositivo.' : 'La playlist verrà ricevuta da DM Recaster Pro.';
  resetInfo(); render(); streamSignature = '';
  if (mode === 'stream') {
    {
      status('Connessione a DM Recaster Pro…'); scrolling('title', 'La tua diretta'); scrolling('artist', 'DM Recaster Pro');
      status('Premi Play per ascoltare la diretta');
    }
  } else {
    const savedIndex=localPageState?tracks.findIndex(t=>trackKey(t)===localPageState.key):-1;
    if(savedIndex>=0)load(savedIndex,false,true,localPageState.position);
    else if(tracks.length)restoreLastTrack();
    else{scrolling('title','');scrolling('artist','');}
    updateBackdrop();status(index>=0?'Premi Play per riprendere':'');
  }
  updateLayout();
}
function cleanTitle(raw) {
  let title = String(raw ?? '').trim();
  const meaningfulNumber = /^\d+(?:[.,]\d+)?\s+(?:years?|miles?|days?|hours?|minutes?|seconds?|weeks?|months?|nights?|ways?|times?|reasons?|steps?|degrees?|percent|millions?|billions?|anni|anno|giorni|giorno|ore|ora|minuti|minuto|secondi|secondo|mesi|mese|settimane|settimana|miglia)\b/i;
  // Strip disc+track together before ordinary track prefixes. Never erase a numeric title.
  const prefix = /^(?:(?:cd|disc|disco)\s*\d+\s*[-–—._:]\s*\d+|\d+\s*[-–—]\s*\d+|\d+)(?:\s*[-–—._:]\s*|\s+)/i;
  while (title && !/^\d+(?:[.,]\d+)*$/.test(title) && !meaningfulNumber.test(title)) {
    const simple = title.replace(/^\d+(?:\s*[-–—._:]\s*|\s+)/, '').trim();
    const next = meaningfulNumber.test(simple) || /^\d+(?:[.,]\d+)*$/.test(simple) ? simple : title.replace(prefix, '').trim();
    if (!next || next === title) break;
    title = next;
  }
  return title;
}
function filenameInfo(name) {
  const stem = cleanTitle(name.replace(/\.[^.]+$/, ''));
  const parts = stem.split(/\s+[-–—]\s+/);
  return parts.length >= 2 ? {artist: parts.shift(), title: cleanTitle(parts.join(' - '))} : {title: stem, artist: ''};
}
function searchTitle(raw) {
  let title = cleanTitle(raw), next;
  const suffix = /\s*(?:\(\s*(?:lyrics|audio|official\s+video|official\s+audio|visualizer)\s*\)|\[\s*(?:lyrics|audio|official\s+video|official\s+audio|visualizer)\s*\])\s*$/i;
  do {next = title.replace(suffix,'').trim();if (next === title) break;title = next;} while (title);
  return title;
}
async function readTrack(track) {
  if (!tracks.includes(track)) return;
  try {
    const tags = IS_ANDROID_APP && window.AndroidMedia?.readLocalMetadata ? JSON.parse(AndroidMedia.readLocalMetadata(track.file.name,track.file.size)) : await DMMetadata.readLocalFile(track.file);
    if (tags.title) tags.title = cleanTitle(tags.title);
    if (!tracks.includes(track)) return;
    for (const key of ['title', 'artist', 'author', 'album', 'genre', 'year']) if (tags[key] && !track.recognized && !track.metadataEnriched) track[key] = tags[key];
    if (tags.cover && !track.recognized && !track.metadataEnriched) track.coverUrl = URL.createObjectURL(tags.cover);
    if(tags.coverUrl && !track.recognized && !track.metadataEnriched)track.coverUrl=tags.coverUrl;
    if (Number.isFinite(tags.duration)) track.duration = durationSeconds(tags.duration);
    track.tagStatus = 'read';
  } catch { track.tagStatus = 'unavailable'; }
  if (!tracks.includes(track)) return;
  track.title = cleanTitle(track.title);
  if(IS_IOS_APP)DMIOS.saveTrack(track).catch(()=>status('Spazio insufficiente per conservare il brano importato'));
  if (mode === 'local' && tracks[index] === track) present(track);
  render();
  if (mode === 'local' && audio.paused && !audio.error && tracks.every(t => t.tagStatus !== 'pending')) {
    status('Playlist pronta · premi Play per ascoltare');
  }
}
$('local').onclick = () => setMode('local'); if ($('stream')) $('stream').onclick = () => setMode('stream');
$('stream-live').onclick=()=>setStreamingSection('live');$('stream-compilation').onclick=()=>setStreamingSection('compilations');$('youtube-back').onclick=closeCompilationPlayer;
$('stream-explore').onclick=()=>setStreamingSection('explore');
$('youtube-browse').onclick=()=>{document.body.classList.add('youtube-browsing');pausePreviousAudioForYouTube();mediaState('paused');closeCompilationPlayer();if(IS_ANDROID_APP&&window.AndroidMedia?.browseYouTube)AndroidMedia.browseYouTube();else window.open('https://m.youtube.com','_blank','noopener');};
window.dmYouTubeBrowserClosed=()=>{document.body.classList.remove('youtube-browsing');if(mode==='stream'&&streamingSection==='compilations')closeCompilationPlayer();};
$('recaster-url').value=recasterBase;
if(IS_ANDROID_APP){window.AndroidMedia?.configureRecaster?.(recasterBase);syncAutoSources();}
$('recaster-form').onsubmit=event=>{
  event.preventDefault();
  try{
    let value=normalizeLiveBaseUrl($('recaster-url').value);
    if(IS_ANDROID_APP){value=AndroidMedia.configureRecaster(value);if(!value)throw Error();value=normalizeLiveBaseUrl(value);}
    recasterBase=value;syncAutoSources(false);localStorage.setItem('dm-recaster-url',value);$('recaster-url').value=value;$('recaster-message').textContent='Indirizzo salvato';$('live-settings').open=false;setStreamingSection('live');
  }catch{$('recaster-message').textContent='Indirizzo non valido: usa IP:Porta della rete locale.';}
};
$('live-settings').addEventListener('toggle',updateLayout);
$('online-search').onsubmit=event=>{event.preventDefault();searchOnline($('online-query').value.trim());};
$('online-back').onclick=()=>{onlineSearchGeneration++;renderOnlineGenres();};
$('online-saved').onclick=()=>{onlineSearchGeneration++;onlineShowingSaved=true;setOnlineCategoryTitle('Playlist Online');$('online-message').textContent='Playlist Online';renderOnlineList(onlinePlaylist.slice());};
$('online-player-back').onclick=leaveOnlinePlayer;
$('youtube-external').onclick=event=>{if(IS_ANDROID_APP&&window.AndroidMedia?.openYouTubeVideo){event.preventDefault();AndroidMedia.openYouTubeVideo(youtubeVideoId);}};
$('stream-compilations').addEventListener('scroll',syncYouTubePlayer,true);
new ResizeObserver(syncYouTubePlayer).observe($('youtube-container'));
function togglePlayback(){const native=window.DMEnhancements?.nativeSnapshot?.();return (native?native.playing:!audio.paused)?pause():play();}
$('play').onclick=togglePlayback; $('stop').onclick = stop;
$('prev').onclick = previousTrack; $('next').onclick = nextTrack;
$('playback-mode').onclick = () => {
  shuffle = !shuffle;
  const button = $('playback-mode');
  button.setAttribute('aria-pressed', String(shuffle));
  button.setAttribute('aria-label', shuffle ? 'Riproduzione casuale' : 'Riproduzione continua');
  button.title = shuffle ? 'Riproduzione casuale: passa a continua' : 'Riproduzione continua: passa a casuale';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (shuffle ? 'M3 5h3l12 14h3m-4-4 4 4-4 4M3 19h3l4-5m4-4 4-5h3m-4-4 4 4-4 4' :
      'M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4m14 0v2a2 2 0 0 1-2 2H3') + '"/></svg>';
  status(shuffle ? 'Riproduzione casuale' : 'Riproduzione continua');
};
$('playlist-toggle').onclick = () => {
  if(IS_IOS_APP&&(mode==='local'||isLiveMode())){libraryView='playlist';libraryGroup=null;render();}
  if(isOnlinePlayback()){leaveOnlinePlayer();onlineShowingSaved=true;setOnlineCategoryTitle('Playlist Online');$('online-message').textContent='Playlist Online';renderOnlineList(onlinePlaylist.slice());return;}
  const panel = $('playlist-panel'), button = $('playlist-toggle'),visualPanel=$('visual-panel');
  panel.hidden = !panel.hidden;
  panel.style.display=panel.hidden?'none':'flex';
  visualPanel.hidden = !panel.hidden;
  visualPanel.style.display=visualPanel.hidden?'none':'block';
  document.body.classList.toggle('playlist-open',!panel.hidden);
  updateLayout();
  audioVisualizer.resize();if(!panel.hidden)window.DMEnhancements?.scrollCurrent?.($('tracks'));
  button.setAttribute('aria-expanded', String(!panel.hidden));
  if(IS_IOS_APP){
    panel.setAttribute('role','region');
    panel.setAttribute('aria-hidden',String(panel.hidden));
    if(!panel.hidden){const top=Math.max(0,document.querySelector('.deck').getBoundingClientRect().top),controls=document.querySelector('.transport').getBoundingClientRect();panel.style.setProperty('--playlist-top',top+'px');panel.style.setProperty('--playlist-bottom',Math.max(12,innerHeight-controls.top+6)+'px');}
  }
  const label = panel.hidden ? 'Mostra playlist' : 'Nascondi playlist';
  button.setAttribute('aria-label', label); button.title = label;
};
$('files').onchange = e => {
  nativeLibraryLoaded = true;
  const selected = Array.from(e.target.files);
  e.target.value = '';
  const added = selected.filter(f => !isHiddenTrack({file:f}) && !/\.m3u8?$/i.test(f.name) && (f.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav|wma|alac|aiff|aif)$/i.test(f.name)));
  const current = tracks[index], wasPlaying = !audio.paused;let updated = 0,reloadCurrent = false;
  for (const file of added) {
    let track = tracks.find(item => item.file.name === file.name && item.file.size === file.size);
    const id = IS_ANDROID_APP ? window.AndroidMedia?.trackId?.(file.name,file.size) : '';
    const url = id ? location.origin + '/local-audio/' + encodeURIComponent(id) : URL.createObjectURL(file);
    if (track) {
      if (track.url?.startsWith('blob:')) URL.revokeObjectURL(track.url);
      Object.assign(track,{file,url,authorized:true,accessError:'',accessReason:'',tagStatus:'pending'});
      updated++;if (track === current) reloadCurrent = true;
    } else {track = {file,...filenameInfo(file.name),url,authorized:true,tagStatus:'pending'};tracks.push(track);}
    if (id) {track.id = id;track.localCoverUrl = location.origin + '/local-cover/' + encodeURIComponent(id);track.localCoverChecked = false;}
    if(IS_ANDROID_APP && window.AndroidMedia && typeof AndroidMedia.folderFor==='function')track.folder=AndroidMedia.folderFor(file.name,file.size);
    readQueue = readQueue.catch(() => {}).then(() => readTrack(track));
  }
  if (reloadCurrent) load(tracks.indexOf(current),wasPlaying,false);else if (index < 0 && tracks.length) restoreLastTrack();
  render(); if (added.length) status(updated ? updated + ' brani aggiornati senza duplicati · autorizzazione rinnovata' : added.length + ' brani aggiunti · lettura metadati');
};
$('seek').oninput = e => { if ((mode === 'local'||isOnlinePlayback()) && Number.isFinite(audio.duration)) audio.currentTime = audio.duration * e.target.value / 100; };
audio.onplay = () => {playIcon(true);keepScreenAwake();};
audio.onplaying = () => {updateLiveIndicator(true);clearTimeout(reconnectTimer);updateBackdrop();if(presentation)mediaInfo(presentation);mediaState('playing');status(isLiveMode() ? 'In ascolto · DM Recaster Pro' : 'Riproduzione in corso');};
audio.onpause = () => {updateLiveIndicator(false); persistPlaybackPosition(true);playIcon(false); if(lastMediaState !== 'stopped')mediaState('paused'); if(IS_ANDROID_APP&&isLiveMode()){status('In attesa di DM Recaster Pro');return;} if(audio.error){reportAudioError();return;} status(lastMediaState === 'stopped' ? 'Riproduzione fermata' : 'In pausa'); };
audio.onended = () => {updateLiveIndicator(false); if (mode === 'local'||isOnlinePlayback()) nextTrack(); else reconnect(); };
audio.onerror = () => {if(isLiveMode()&&(!streamWanted||!audio.getAttribute('src')||!audio.error))return;updateLiveIndicator(false);reconnect();reportAudioError();};
audio.onwaiting = () => {updateLiveIndicator(false);
  if (audio.error) {reportAudioError();return;}
  mediaState('buffering');
  status(isLiveMode() ? 'Connessione e caricamento streaming…' : 'Caricamento audio…');
  if (mode === 'stream' && streamWanted) {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {if (audio.readyState < 3) reconnect(0);}, 10000);
  }
};
audio.ontimeupdate = () => {
  persistPlaybackPosition();
  if (performance.now()-lastMediaPosition>2000) {lastMediaPosition=performance.now();mediaState(lastMediaState);}
  const liveClock=liveTrackClock();
  $('elapsed').textContent=time(liveClock?liveClock.position:audio.currentTime);
  if(liveClock){$('duration').textContent=liveClock.duration>0?time(liveClock.duration):'LIVE';$('seek').value=liveClock.duration>0?liveClock.position/liveClock.duration*100:0;}
  if (mode === 'local'||isOnlinePlayback()) { $('duration').textContent = time(audio.duration); $('seek').value = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration * 100 : 0; }
};
audio.onloadedmetadata = () => {
  if(isOnlinePlayback()&&Number.isFinite(audio.duration)){onlineCurrent.duration=audio.duration;$('duration').textContent=time(audio.duration);mediaInfo(presentation);}
  if (mode === 'local' && tracks[index] && Number.isFinite(audio.duration)) {
    loadedTrackKey=trackKey(tracks[index]);
    if(pendingResume&&pendingResume.key===loadedTrackKey){const position=Math.min(pendingResume.position,Math.max(0,audio.duration-.05));audio.currentTime=position;pendingResume=null;}
    persistPlaybackPosition(true);
    tracks[index].duration = durationSeconds(audio.duration); render();
    mediaInfo(tracks[index]);
  }
};
audio.onseeked = () => {if(lastMediaState !== 'stopped')mediaState(audio.paused ? 'paused' : 'playing');};
if ('mediaSession' in navigator && !IS_ANDROID_APP && !(IS_IOS_APP&&window.webkit?.messageHandlers?.dmRemotePlayer)) {
  const actions={play:()=>window.dmRemotePlay?window.dmRemotePlay('remote'):play(),pause,stop};
  if(IS_IOS_APP)Object.assign(actions,{previoustrack:previousTrack,nexttrack:nextTrack,seekto:details=>{if(Number.isFinite(details.seekTime)&&!isLiveMode()){audio.currentTime=Math.max(0,Math.min(Number.isFinite(audio.duration)?audio.duration:Infinity,details.seekTime));syncIOSMediaSession();}},seekbackward:details=>{if(!isLiveMode())audio.currentTime=Math.max(0,audio.currentTime-(details.seekOffset||10));},seekforward:details=>{if(!isLiveMode())audio.currentTime=Math.min(Number.isFinite(audio.duration)?audio.duration:Infinity,audio.currentTime+(details.seekOffset||10));}});
  for(const [action,handler] of Object.entries(actions))try{navigator.mediaSession.setActionHandler(action,handler);}catch{}

}
if ('serviceWorker' in navigator && !IS_ANDROID_APP && !IS_IOS_APP)
  navigator.serviceWorker.register('/sw.js').catch(() => {});

function syncIOSMediaSession(){
  if(!IS_IOS_APP||!navigator.mediaSession)return;
  try{navigator.mediaSession.playbackState=audio.paused||audio.ended?'paused':'playing';}catch{}
  try{if(isLiveMode()||!Number.isFinite(audio.duration)||audio.duration<=0)navigator.mediaSession.setPositionState?.();else navigator.mediaSession.setPositionState?.({duration:audio.duration,playbackRate:audio.playbackRate||1,position:Math.max(0,Math.min(audio.duration,audio.currentTime))});}catch{}
}
if(IS_IOS_APP){
  for(const event of ['timeupdate','loadedmetadata','durationchange','play','playing','pause','seeked','ratechange','ended'])audio.addEventListener(event,syncIOSMediaSession);
  document.addEventListener('visibilitychange',syncIOSMediaSession);window.addEventListener('dm:app-resumed',syncIOSMediaSession);
}
let screenWakeLock = null, screenWakePending = false;
async function keepScreenAwake() {
  if (document.visibilityState !== 'visible') return;
  if (IS_ANDROID_APP) {
    try {window.AndroidMedia?.keepScreenOn?.(true);} catch {}
  }
  if (!navigator.wakeLock || screenWakeLock || screenWakePending) return;
  screenWakePending = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    screenWakeLock = lock;
    lock.addEventListener('release', () => {if (screenWakeLock === lock) screenWakeLock = null;});
    if (lock.released) screenWakeLock = null;
  } catch {} finally {screenWakePending = false;}
}
document.addEventListener('visibilitychange', keepScreenAwake);
audio.addEventListener('playing', keepScreenAwake);
keepScreenAwake();

function restoreNativeLibrary() {
  try {
    clearTimeout(catalogTimer);
    const playing=tracks[index];
    if(window.AndroidMedia && typeof AndroidMedia.library==='function') {
      const saved=JSON.parse(AndroidMedia.library());
      if(Array.isArray(saved)){const ids=new Set(saved.map(t=>t.id));tracks=tracks.filter(t=>ids.has(t.id)&&!isHiddenTrack(t));index=playing?tracks.indexOf(playing):-1;}
      if(Array.isArray(saved)) for(const item of saved) {
        if(!item.id || !item.name || /\.m3u8?$/i.test(item.name)||isHiddenTrack(item))continue;
        const path=encodeURIComponent(item.id);
        const fallback=filenameInfo(item.name);
        const title = cleanTitle(item.title) || fallback.title;
        const titleChanged = title !== (item.title || '').trim();
        const existing=tracks.find(t=>t.id===item.id);
        const restored={...item,title,artist:item.artist?.trim() || fallback.artist,accessError:item.authorized===false?FILE_ACCESS_MESSAGE:'',
          duration:durationSeconds(item.duration,item.durationUnit || 'ms'),durationUnit:'s',
          coverSearchVersion:titleChanged && item.artworkFile ? 0 : item.coverSearchVersion,
          file:{name:item.name,size:item.size||0,webkitRelativePath:''},
          url:location.origin+'/local-audio/'+path,coverUrl:item.hasCachedCover ? location.origin+'/local-cover/'+path : item.coverUrl && !item.coverUrl.includes('/local-cover/') ? item.coverUrl : '',
          localCoverUrl:location.origin+'/local-cover/'+path,onlineCoverCached:!!item.artworkFile,tagStatus:'read'};
        if(existing){if(existing.coverUrl&&!restored.coverUrl)restored.coverUrl=existing.coverUrl;Object.assign(existing,restored);}else tracks.push(restored);
      }
    }
    nativeLibraryLoaded=true;
    if(mode==='local'&&tracks.length && index<0)restoreLastTrack();
    render();
  } catch {nativeLibraryLoaded=false;}
}








window.dmLibraryChanged=message=>{restoreNativeLibrary();status(message || '');};
if(IS_ANDROID_APP){restoreNativeLibrary();window.AndroidMedia?.scanMusic?.();}
if(IS_IOS_APP)try{Promise.resolve(window.DMIOS?.library?.()||[]).then(saved=>{for(const track of saved){if(isHiddenTrack(track))continue;if(tracks.some(t=>t.file.name===track.file.name&&t.file.size===track.file.size))continue;track.title=cleanTitle(track.title)||filenameInfo(track.file.name).title;track.url=URL.createObjectURL(track.file);tracks.push(track);}if(index<0&&tracks.length)restoreLastTrack();render();}).catch(err=>{console.error(err);status('Importa i brani da File per creare la libreria');});}catch(err){console.error('Ripristino libreria iOS',err);}

function startIOSSplashCube(){
  if(!IS_IOS_APP)return;
  const intro=document.getElementById('intro'),cube=intro?.querySelector('.logo-cube');if(!cube)return;
  const logo=document.getElementById('splash-screen')?.getAttribute('src');
  if(logo)for(const face of cube.querySelectorAll('.face'))face.style.backgroundImage='url("'+logo+'")';
  cube.classList.add('splash-rotating');cube.style.animationPlayState='running';cube.style.webkitAnimationPlayState='running';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startIOSSplashCube,{once:true});else startIOSSplashCube();
const intro=document.getElementById('intro');
const versionBadge=document.getElementById('app-version');
if(versionBadge){const version=document.querySelector('meta[name="app-version"]')?.content;if(version)versionBadge.textContent='v'+version;}
if(intro){setTimeout(()=>{intro.classList.add('intro-out');document.body.classList.add('intro-done');setTimeout(()=>intro.remove(),850);},2500);}
window.addEventListener('resize',()=>requestAnimationFrame(updateLayout));
new MutationObserver(updateLayout).observe($('visual-panel'),{attributes:true,attributeFilter:['data-visual']});
window.addEventListener('pagehide',()=>persistPlaybackPosition(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)persistPlaybackPosition(true);});
requestAnimationFrame(updateLayout);

/* Linear seekbar with real buffered ranges and a shared-analysis liquid overlay. */
function initializeWaveformSeekbar(){
  const host=$('waveform-seek'),seek=$('seek'),cursor=$('seek-cursor'),progress=$('seek-progress'),buffer=$('seek-buffered'),canvas=$('seek-liquid'),ctx=canvas.getContext('2d');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,dragging=false,ratio=0,pointerId=null,lastSeek=0,bufferPoll=0,lastPaint=0,lastBufferRead=0,bufferKey='',paletteKey='',colors=[],energy=0,wavePhase=0,lastWaveAt=0,width=0,height=0,resizePending=true,bufferDirty=true;
  let resumedClock=null,observedTime=-1,observedAt=0;
  let waveGradient=null,renderedDpr=0;
  function playbackClock(){
    const live=liveTrackClock();if(live)return live;
    const native=window.DMEnhancements?.nativeSnapshot?.();if(native)return native;
    const now=Date.now(),current=audio.currentTime;
    if(current!==observedTime){observedTime=current;observedAt=now;}
    const matching=resumedClock&&presentation&&resumedClock.id===mediaId(presentation);
    if(matching&&resumedClock.playing&&now-resumedClock.updatedAt<1500&&(audio.paused||now-observedAt>600))return {...resumedClock,position:resumedClock.position+Math.max(0,now-resumedClock.updatedAt)/1000};
    return null;
  }
  const canSeek=()=>!seek.disabled&&(window.DMEnhancements?.nativeSnapshot?.()?.duration>0||(Number.isFinite(audio.duration)&&audio.duration>0));
  function draw(now,fromAndroid=false){
    frame=0;if(document.hidden&&!fromAndroid)return;
    if(resizePending){
      width=host.clientWidth;height=host.clientHeight;
      const dpr=DMAudioVisualizer.pixelRatio(),pixelsWide=Math.max(1,Math.round(width*dpr)),pixelsHigh=Math.max(1,Math.round(height*dpr));
      if(canvas.width!==pixelsWide||canvas.height!==pixelsHigh||renderedDpr!==dpr){
        if(canvas.width!==pixelsWide)canvas.width=pixelsWide;
        if(canvas.height!==pixelsHigh)canvas.height=pixelsHigh;
        ctx.setTransform(dpr,0,0,dpr,0,0);renderedDpr=dpr;waveGradient=null;
      }
      resizePending=false;
    }
    if(!width||!height)return;
    const theme=document.body.classList.contains('explore-theme')?'club':document.body.classList.contains('streaming')?'live':'local';
    if(theme!==paletteKey){paletteKey=theme;const style=getComputedStyle(host);colors=[style.getPropertyValue('--wave-start').trim(),style.getPropertyValue('--wave-end').trim()];waveGradient=null;}
    const native=playbackClock();const length=native?.duration??audio.duration,valid=Number.isFinite(length)&&length>0,playing=native?!!native.playing:!audio.paused&&!audio.ended&&audio.readyState>=3;
    const position=dragging?ratio:valid?Math.max(0,Math.min(1,(native?.position??audio.currentTime)/length)):isLiveMode()&&playing?1:0;
    if(bufferDirty||now-lastBufferRead>=250){
      lastBufferRead=now;bufferDirty=false;const ranges=[];
      buffer.hidden=mode!=='stream';if(mode==='stream'&&(!native||isLiveMode()&&!window.DMEnhancements?.nativeActive))try{const liveEnd=!valid&&audio.buffered.length?audio.buffered.end(audio.buffered.length-1):0,base=valid?(isLiveMode()?audio.currentTime-(native?.position||0):0):Math.max(0,liveEnd-30),span=valid?length:Math.max(1,liveEnd-base);for(let i=0;i<audio.buffered.length;i++)ranges.push([Math.max(0,(audio.buffered.start(i)-base)/span),Math.min(1,(audio.buffered.end(i)-base)/span)]);}catch{}
      const key=JSON.stringify(ranges);if(key!==bufferKey){bufferKey=key;buffer.replaceChildren();for(const [start,end] of ranges){const span=document.createElement('span');span.style.left=(start*100)+'%';span.style.width=(Math.max(0,end-start)*100)+'%';buffer.appendChild(span);}}
    }
    host.classList.toggle('is-live',isLiveMode());cursor.style.left=(position*100)+'%';progress.style.width=(position*100)+'%';host.classList.toggle('is-disabled',!canSeek());host.setAttribute('aria-disabled',String(!canSeek()));
    seek.value=String(position*100);seek.setAttribute('aria-valuetext',time(position*(valid?length:0))+' / '+(valid?time(length):isLiveMode()?'LIVE':'0:00'));
    if(!playing||now-lastPaint>=1000/60-1){
      lastPaint=now;ctx.clearRect(0,0,width,height);
      let target=0;try{target=audioVisualizer.liquidEnergy(now);}catch{}
      energy=playing?target:0;
      const step=lastWaveAt?Math.min(50,Math.max(0,now-lastWaveAt)):0;lastWaveAt=now;
      if(playing&&!reduced.matches)wavePhase+=step*(.00035+energy*.003);
      const amplitude=playing&&!reduced.matches?Math.min(height/2-3,1+energy*14):0,filled=width*position,baseline=height/2;
      if(amplitude>.05&&filled>0){
        if(!waveGradient){waveGradient=ctx.createLinearGradient(0,0,width,0);waveGradient.addColorStop(0,colors[0]||'#38acff');waveGradient.addColorStop(.55,'rgba(255,255,255,.92)');waveGradient.addColorStop(1,colors[1]||'#75daff');}
        const gradient=waveGradient;
        ctx.save();ctx.beginPath();ctx.rect(0,0,filled,height);ctx.clip();ctx.fillStyle=gradient;ctx.strokeStyle=gradient;ctx.lineJoin='round';ctx.lineCap='round';
        for(let layer=0;layer<3;layer++){
          ctx.beginPath();ctx.moveTo(0,baseline);
          for(let x=0;x<=filled+4;x+=4){const at=Math.min(x,filled),edge=Math.pow(Math.max(0,Math.sin(Math.PI*at/Math.max(1,filled))),.5);const wave=.52+.31*Math.sin(at*.032-wavePhase+layer*1.6)+(.04+energy*.13)*Math.sin(at*.071+wavePhase*.65+layer);ctx.lineTo(at,baseline-amplitude*edge*wave*(1-layer*.14));}
          ctx.lineTo(filled,baseline);ctx.globalAlpha=.28;ctx.lineWidth=6;ctx.strokeStyle=gradient;ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=2;ctx.strokeStyle="rgba(255,255,255,.95)";ctx.stroke();ctx.closePath();ctx.globalAlpha=.1+layer*.04;ctx.fill();
        }ctx.restore();
      }
    }
    if(playing&&!reduced.matches)frame=requestAnimationFrame(draw);
  }
  function schedule(){if(document.hidden)return;if(!frame)frame=requestAnimationFrame(draw);}
  function synchronizePlayback(fromAndroid=false){
    if(document.hidden&&!fromAndroid)return;
    try{if(fromAndroid&&!window.DMEnhancements?.nativeActive)window.DMEnhancements?.refreshPlayback?.();}catch(e){console.warn("Ripristino sessione",e);}
    const native=playbackClock();
    const isPlaying=native?!!native.playing:!audio.paused&&!audio.ended;
    if(!isPlaying){clearInterval(bufferPoll);bufferPoll=0;}
    if($('play').getAttribute('aria-label')!==(isPlaying?'Pausa':'Riproduci'))playIcon(isPlaying);
    const position=native?.position??audio.currentTime,length=native?.duration??audio.duration;
    if(!dragging){$('elapsed').textContent=time(position);$('duration').textContent=isLiveMode()&&!(length>0)?'LIVE':time(length);seek.value=Number.isFinite(length)&&length>0?Math.max(0,Math.min(100,position/length*100)):0;}
    cancelAnimationFrame(frame);frame=0;lastPaint=0;bufferDirty=true;
    if(fromAndroid)resizePending=true;
    draw(performance.now(),fromAndroid);
    try{if(isPlaying&&!window.DMEnhancements?.nativeActive)audioVisualizer.syncPlaybackFrame();}catch(e){console.warn("Ripristino analizzatore",e);}
  }
  // Invoked by the foreground Activity, independently of WebView JS timers.
  window.dmPlaybackUiTick=state=>{
    if(state&&state.id){resumedClock=state;if(state.state!==undefined)window.DMEnhancements?.receiveNativeSnapshot?.(state);}
    synchronizePlayback(true);
  };
  function updateBufferPolling(){
    clearInterval(bufferPoll);bufferPoll=0;
    if(!document.hidden&&(window.DMEnhancements?.nativeSnapshot?.()?.playing||!audio.paused&&!audio.ended))bufferPoll=setInterval(synchronizePlayback,200);
    schedule();
  }
  function commit(force=false){if(!canSeek())return;const now=performance.now();if(!force&&now-lastSeek<60)return;lastSeek=now;try{const native=window.DMEnhancements?.nativeSnapshot?.();if(native)DMEnhancements.nativeCommand('seek',ratio*native.duration);else audio.currentTime=Math.max(0,Math.min(audio.duration,ratio*audio.duration));}catch{}}
  function move(clientX,force=false){const box=host.getBoundingClientRect();ratio=Math.max(0,Math.min(1,(clientX-box.left)/Math.max(1,box.width)));seek.value=String(ratio*100);$('elapsed').textContent=time(ratio*audio.duration);commit(force);schedule();}
  function begin(clientX){if(!canSeek())return false;dragging=true;host.classList.add('is-dragging');try{seek.focus({preventScroll:true});}catch{seek.focus();}move(clientX,true);return true;}
  function finish(clientX,cancelled=false){if(!dragging)return;if(!cancelled&&Number.isFinite(clientX))move(clientX,true);else commit(true);dragging=false;pointerId=null;host.classList.remove('is-dragging');persistPlaybackPosition(true);schedule();}
  if('PointerEvent' in window){
    host.addEventListener('pointerdown',event=>{if(event.isPrimary===false||event.button>0)return;if(begin(event.clientX)){event.preventDefault();pointerId=event.pointerId;try{host.setPointerCapture(pointerId);}catch{}}});
    host.addEventListener('pointermove',event=>{if(dragging&&event.pointerId===pointerId){event.preventDefault();move(event.clientX);}});
    host.addEventListener('pointerup',event=>{if(event.pointerId===pointerId)finish(event.clientX);});
    host.addEventListener('pointercancel',event=>{if(event.pointerId===pointerId)finish(event.clientX,true);});
    host.addEventListener('lostpointercapture',()=>finish(undefined,true));
  }else{
    host.addEventListener('touchstart',event=>{if(event.touches.length===1&&begin(event.touches[0].clientX))event.preventDefault();},{passive:false});
    host.addEventListener('touchmove',event=>{if(dragging&&event.touches.length){event.preventDefault();move(event.touches[0].clientX);}},{passive:false});
    host.addEventListener('touchend',event=>finish(event.changedTouches[0]?.clientX));host.addEventListener('touchcancel',()=>finish(undefined,true));
    host.addEventListener('mousedown',event=>{if(event.button===0&&begin(event.clientX))event.preventDefault();});document.addEventListener('mousemove',event=>{if(dragging)move(event.clientX);});document.addEventListener('mouseup',event=>finish(event.clientX));
  }
  window.addEventListener('dm-native-position',schedule);seek.addEventListener('input',schedule);
  for(const name of ['timeupdate','progress','loadedmetadata','durationchange','seeked','seeking','emptied','loadstart','ended'])audio.addEventListener(name,()=>{bufferDirty=true;schedule();});
  for(const name of ['play','playing','pause','ended','emptied','error','waiting','stalled'])audio.addEventListener(name,updateBufferPolling);
  new MutationObserver(schedule).observe(seek,{attributes:true,attributeFilter:['disabled']});
  new MutationObserver(()=>{resizePending=true;updateBufferPolling();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;if(dragging)finish(undefined,true);}updateBufferPolling();});
  window.addEventListener('pagehide',()=>{clearInterval(bufferPoll);bufferPoll=0;});
  new ResizeObserver(()=>{resizePending=true;schedule();}).observe(host);
  function wakeLiquid(){
    if(document.hidden)return;
    window.DMEnhancements?.refreshPlayback?.();
    const native=window.DMEnhancements?.nativeSnapshot?.(),playing=native?!!native.playing:!audio.paused&&!audio.ended;
    playIcon(playing);
    if(playing){
      if(!native){audioVisualizer.prepare().then(()=>audioVisualizer.refresh()).catch(()=>{});audio.ontimeupdate?.();}
      else{if(audioVisualizer.context)audioVisualizer.context.resume().catch(()=>{});$('elapsed').textContent=time(native.position);$('duration').textContent=isLiveMode()?'LIVE':time(native.duration);$('seek').value=native.duration>0?native.position/native.duration*100:0;}
    }
    cancelAnimationFrame(frame);frame=0;resizePending=true;bufferDirty=true;lastPaint=0;lastBufferRead=0;
    updateBufferPolling();synchronizePlayback();
  }
  document.addEventListener('visibilitychange',wakeLiquid);window.addEventListener('dm:app-resumed',wakeLiquid);window.addEventListener('focus',wakeLiquid);window.addEventListener('pageshow',wakeLiquid);window.addEventListener('blur',()=>finish(undefined,true));window.addEventListener('resize',()=>{resizePending=true;schedule();});schedule();
}
try{initializeWaveformSeekbar();}catch(err){console.error('Inizializzazione barra del tempo',err);if(!IS_IOS_APP)throw err;}

for(const event of ['play','playing','pause','ended','emptied'])audio.addEventListener(event,updateOnlinePreviewButtons);

// Isolate a horizontal swipe from the player; retain native scrolling and taps.
(()=>{
  const strip=$('online-strip');let gesture=null,swipedUntil=0;
  const enabled=()=>document.body.classList.contains('online-playing')&&window.innerWidth>window.innerHeight;
  strip.addEventListener('touchstart',event=>{if(!enabled()||event.touches.length!==1){gesture=null;return;}gesture={x:event.touches[0].clientX,y:event.touches[0].clientY};event.stopPropagation();},{passive:true});
  strip.addEventListener('touchmove',event=>{
    if(!gesture||!enabled()||event.touches.length!==1)return;
    const dx=event.touches[0].clientX-gesture.x,dy=event.touches[0].clientY-gesture.y;
    if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){
      swipedUntil=Date.now()+350;event.stopPropagation();
      const atEdge=dx>0?strip.scrollLeft<=0:strip.scrollLeft>=strip.scrollWidth-strip.clientWidth-1;
      if(atEdge&&event.cancelable)event.preventDefault();
    }
  },{passive:false});
  strip.addEventListener('touchend',()=>{gesture=null;},{passive:true});strip.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  strip.addEventListener('click',event=>{if(enabled()&&Date.now()<swipedUntil){event.preventDefault();event.stopImmediatePropagation();}},true);
})();


/* Accessory resume uses the last local/LIVE source, not a second audio element. */
let bluetoothAutoEnabled=true,bluetoothBringToFront=false,bluetoothResumeBusy=false,bluetoothLastAuto=0;
try{const saved=localStorage.getItem('dm-bluetooth-auto');if(saved!==null)bluetoothAutoEnabled=saved==='true';else if(IS_ANDROID_APP&&window.AndroidMedia?.bluetoothResumeState)bluetoothAutoEnabled=JSON.parse(AndroidMedia.bluetoothResumeState()).enabled!==false;bluetoothBringToFront=localStorage.getItem('dm-bluetooth-foreground')==='true';}catch{}
function saveBluetoothSource(){
  if(mode!=='local'&&!isLiveMode())return;
  const value={source:isLiveMode()?'live':'local',url:isLiveMode()?normalizeLiveBaseUrl(recasterBase):'',updatedAt:Date.now()};
  try{localStorage.setItem('dm-bluetooth-source',JSON.stringify(value));window.AndroidMedia?.saveBluetoothSource?.(JSON.stringify(value));}catch{}
}
function publishIOSRemoteState(){
  if(!IS_IOS_APP||!window.webkit?.messageHandlers?.dmRemotePlayer)return;
  const track=isLiveMode()?streamTrack:isOnlinePlayback()?onlineCurrent:tracks[index],clock=liveTrackClock();
  try{window.webkit.messageHandlers.dmRemotePlayer.postMessage({title:track?.title||'DM Audio Player',artist:track?.artist||'',cover:track?.coverUrl||DEFAULT_COVER,playing:!audio.paused&&!audio.ended,live:isLiveMode(),duration:clock?.duration||(Number.isFinite(audio.duration)?audio.duration:0),position:clock?.position||(Number.isFinite(audio.currentTime)?audio.currentTime:0),autoEnabled:bluetoothAutoEnabled});}catch(error){console.warn('Controlli autoradio iOS',error);}
}
window.dmRemotePlay=async function(reason='remote'){
  if(reason==='bluetooth'&&!bluetoothAutoEnabled)return;
  if(bluetoothResumeBusy)return;
  if(reason==='bluetooth'&&Date.now()-bluetoothLastAuto<5000)return;
  if(reason==='bluetooth')bluetoothLastAuto=Date.now();bluetoothResumeBusy=true;
  try{
    const native=window.DMEnhancements?.nativeSnapshot?.();if(native?.playing)return;
    if(native){DMEnhancements.nativeCommand('play');return;}
    let saved;try{saved=JSON.parse(localStorage.getItem('dm-bluetooth-source')||'null');}catch{}
    if(saved?.source==='live'){
      if(saved.url){recasterBase=normalizeLiveBaseUrl(saved.url);localStorage.setItem('dm-recaster-url',recasterBase);}
      if(mode!=='stream')setMode('stream');if(!isLiveMode())setStreamingSection('live');
    }else{
      if(mode!=='local')setMode('local');
      if(!tracks.length&&IS_IOS_APP&&window.DMIOS?.library){const restored=await DMIOS.library();for(const t of restored){if(isHiddenTrack(t))continue;if(tracks.some(row=>row.id===t.id&&t.id||row.file?.name===t.file?.name&&row.file?.size===t.file?.size))continue;t.url=URL.createObjectURL(t.file);tracks.push(t);}}
      if(index<0&&tracks.length)restoreLastTrack();
      if(index<0){status('Aggiungi i brani per abilitare la ripresa Bluetooth');return;}
    }
    if(audio.paused||audio.ended)await play();publishIOSRemoteState();
  }catch(error){console.error('Ripresa autoradio',error);status('Ripresa non disponibile: apri il player e premi Play');}finally{bluetoothResumeBusy=false;}
};
window.dmRemoteCommand=(action,position=0)=>{
  if(action==='play')return window.dmRemotePlay('remote');
  if(action==='toggle'){const native=window.DMEnhancements?.nativeSnapshot?.();return (native?native.playing:!audio.paused)?pause():window.dmRemotePlay('remote');}
  if(action==='pause')return pause();if(action==='stop')return stop();
  if(action==='next')return nextTrack();if(action==='previous')return previousTrack();
  if(action==='seek'&&!isLiveMode()&&Number.isFinite(position))audio.currentTime=Math.max(0,Math.min(Number.isFinite(audio.duration)?audio.duration:Infinity,position));
};
window.addEventListener('dm:bluetooth-auto',()=>window.dmRemotePlay('bluetooth'));
const bluetoothDialog=$('bluetooth-settings-dialog'),bluetoothToggle=$('bluetooth-auto'),foregroundToggle=$('bluetooth-foreground');
bluetoothToggle.checked=bluetoothAutoEnabled;foregroundToggle.checked=bluetoothBringToFront;$('bluetooth-android-options').hidden=!IS_ANDROID_APP;
function saveBluetoothOptions(){bluetoothAutoEnabled=bluetoothToggle.checked;bluetoothBringToFront=foregroundToggle.checked;try{localStorage.setItem('dm-bluetooth-auto',String(bluetoothAutoEnabled));localStorage.setItem('dm-bluetooth-foreground',String(bluetoothBringToFront));window.AndroidMedia?.setBluetoothResume?.(bluetoothAutoEnabled);window.AndroidMedia?.setBluetoothForeground?.(bluetoothBringToFront);}catch{}publishIOSRemoteState();}
bluetoothToggle.onchange=saveBluetoothOptions;foregroundToggle.onchange=saveBluetoothOptions;
$('bluetooth-settings-open').onclick=()=>{bluetoothDialog.hidden=false;};$('bluetooth-settings-close').onclick=()=>{bluetoothDialog.hidden=true;};
$('bluetooth-associate').onclick=()=>window.AndroidMedia?.associateBluetoothCar?.();
saveBluetoothOptions();
let remoteStateAt=0;
for(const name of ['playing','pause','ended','loadedmetadata','seeked'])audio.addEventListener(name,()=>{if(name==='playing')saveBluetoothSource();publishIOSRemoteState();});
audio.addEventListener('timeupdate',()=>{if(Date.now()-remoteStateAt>1000){remoteStateAt=Date.now();publishIOSRemoteState();}});
if(IS_IOS_APP&&window.webkit?.messageHandlers?.dmRemotePlayer){window.webkit.messageHandlers.dmRemotePlayer.postMessage({ready:true,autoEnabled:bluetoothAutoEnabled});publishIOSRemoteState();}

function reattachNativePlayer(){if(!IS_ANDROID_APP||document.hidden)return;try{window.DMEnhancements?.refreshPlayback?.();const state=JSON.parse(window.AndroidMedia?.nativePlaybackState?.()||'{}');if(state.id&&state.state!==1&&state.state!==7){document.getElementById('intro')?.remove();document.body.classList.add('intro-done');window.DMEnhancements?.receiveNativeSnapshot?.(state);window.dmPlaybackUiTick?.(state);}}catch(error){console.warn('Riaggancio playback',error);}}
document.addEventListener('DOMContentLoaded',reattachNativePlayer);document.addEventListener('visibilitychange',reattachNativePlayer);window.addEventListener('dm:app-resumed',reattachNativePlayer);window.addEventListener('focus',reattachNativePlayer);setTimeout(reattachNativePlayer,0);
