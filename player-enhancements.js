/* Player controls, native background handoff and touch refresh. */
window.DMEnhancements=(()=>{
  let nativeActive=false,syncing=false,snapshot=null,nativeTimer=0,lastOnlineId='',lastCoverTry=0,coverBusy=false;
  const nativeCommand=(action,position=0)=>{window.AndroidMedia?.nativePlaybackCommand?.(action,position);if(snapshot&&['play','pause','stop'].includes(action)){snapshot.playing=action==='play';playIcon(snapshot.playing);}if(action==='stop'){nativeActive=false;snapshot=null;}setTimeout(()=>{if(nativeActive)pollNative();},180);};
  function centerStrip(){const strip=$('online-strip'),card=strip.querySelector('.is-active');if(!card||!strip.clientWidth)return;requestAnimationFrame(()=>{const left=Math.max(0,Math.min(strip.scrollWidth-strip.clientWidth,card.offsetLeft-strip.clientWidth/2+card.clientWidth/2));try{strip.scrollTo({left,behavior:'smooth'});}catch{strip.scrollLeft=left;}});}
  function scrollCurrent(list,align='start'){requestAnimationFrame(()=>{const active=list.querySelector('.active');if(active)list.scrollTop+=active.getBoundingClientRect().top-list.getBoundingClientRect().top-(align==='center'?(list.clientHeight-active.clientHeight)/2:0);});}
  function updateQuickActions(){
    const button=$('playlist-current'),download=$('player-download'),online=isOnlinePlayback(),track=online?onlineCurrent:tracks[index];
    button.hidden=mode==='stream'&&!online;button.disabled=!track;download.hidden=!online;download.disabled=!onlineCurrent?.downloadUrl;
    const saved=track&&(online?onlinePlaylist.some(t=>t.id===track.id):playlistIds.includes(trackKey(track)));
    button.classList.toggle('is-saved',!!saved);button.setAttribute('aria-label',saved?'Rimuovi dalla playlist':'Aggiungi alla playlist');button.title=button.getAttribute('aria-label');
    button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="'+(saved?'#ff3b5c':'#2db4ff')+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(saved?'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7':'M12 4v16M4 12h16')+'"/></svg>';
  }
  $('playlist-current').onclick=()=>{if(isOnlinePlayback()){saveOnlineTrack(onlineCurrent);}else{const track=tracks[index];if(!track)return;const key=trackKey(track),at=playlistIds.indexOf(key);if(at>=0)playlistIds.splice(at,1);else playlistIds.push(key);savePlaylist();render();}updateQuickActions();};
  $('player-download').onclick=()=>{if(isOnlinePlayback())downloadOnlineTrack(onlineCurrent);};
  function markOnlineRows(){const id=onlineCurrent?.id||lastOnlineId;for(const row of $('online-list').children)row.classList.toggle('active',row.dataset.trackId===id);}
  function nativeSnapshot(){return nativeActive&&snapshot?{...snapshot,position:snapshot.position+(snapshot.playing?Math.max(0,Date.now()-(snapshot.updatedAt||Date.now()))/1000:0)}:null;}
  function pollNative(){
    if(!IS_ANDROID_APP||!window.AndroidMedia?.nativePlaybackState)return;
    let data;try{data=JSON.parse(AndroidMedia.nativePlaybackState());}catch{return;}
    if(!data.id||data.state===1||data.state===7){if(nativeActive){nativeActive=false;snapshot=null;playIcon(false);audioVisualizer.suspendProcessing();}return;}
    if(data.playing&&data.updatedAt)data.position=Math.min(data.duration||Infinity,data.position+Math.max(0,Date.now()-data.updatedAt)/1000);data.updatedAt=Date.now();nativeActive=true;snapshot=data;syncing=true;
    if(!data.network){if(mode!=='local')setMode('local');const found=tracks.findIndex(t=>t.id===data.id);if(found>=0&&index!==found)load(found,false,false,data.position);}
    else if(mode==='stream'&&streamingSection==='explore'){const found=onlineQueue.find(t=>t.id===data.id);if(found&&onlineCurrent?.id!==found.id){onlineCurrent=found;lastOnlineId=found.id;present({...found,coverUrl:found.coverUrl?onlineUrl(found.coverUrl):DEFAULT_COVER});for(const card of $('online-strip').children)card.classList.toggle('is-active',card.dataset.trackId===found.id);centerStrip();}}
    syncing=false;updateOnlinePreviewButtons();window.dispatchEvent(new Event('dm-native-position'));playIcon(data.playing);$('elapsed').textContent=time(data.position);$('duration').textContent=isLiveMode()?'LIVE':time(data.duration);$('seek').value=data.duration>0?data.position/data.duration*100:0;updateQuickActions();
  }
  function acceptNativePlayback(){nativeActive=true;audio.pause();audioVisualizer.suspendProcessing();pollNative();}
  function releaseNativePlayback(){if(nativeActive&&!syncing){nativeCommand('stop');nativeActive=false;snapshot=null;}}
  function requestBackgroundPlayback(){
    if(!IS_ANDROID_APP||nativeActive||!window.AndroidMedia?.backgroundPlayback)return false;
    const track=mode==='local'?tracks[index]:onlineCurrent;if(!track&&!isLiveMode())return false;
    persistPlaybackPosition(true);
    const current=track||streamTrack||{},payload={id:current.id||'recaster-live',local:mode==='local',live:isLiveMode(),title:current.title||'DM Recaster Pro',artist:current.artist||'',position:isLiveMode()?0:(pendingResume?.position??audio.currentTime??0),duration:current.duration||0,url:isLiveMode()?recasterBase:current.url};
    if(mode==='stream')payload.queue=(isLiveMode()?[payload]:onlineQueue).slice(0,100).map(t=>({id:t.id,title:t.title,artist:t.artist,duration:t.duration,url:t.url,live:!!t.live}));
    try{if(!AndroidMedia.backgroundPlayback(JSON.stringify(payload)))return false;nativeActive=true;snapshot={...payload,playing:true,state:3,network:mode==='stream'};streamWanted=false;clearTimeout(reconnectTimer);audio.pause();if(androidStream)androidStream.stop();audio.removeAttribute('src');audio.load();audioVisualizer.suspendProcessing();return true;}catch{return false;}
  }
  function armNativePolling(){clearInterval(nativeTimer);nativeTimer=0;if(!document.hidden){pollNative();nativeTimer=setInterval(()=>{if(nativeActive)pollNative();},750);}}
  function resumeVisible(){if(document.hidden){if(audio.paused)audioVisualizer.suspendProcessing();}else if(!audio.paused)audioVisualizer.prepare().catch(()=>{});armNativePolling();}
  document.addEventListener('visibilitychange',resumeVisible);window.addEventListener('focus',resumeVisible);window.addEventListener('pageshow',resumeVisible);
  function refreshGesture(list,refresh){
    let start=null,pull=0,busy=false;const indicator=$('pull-refresh-indicator');
    list.addEventListener('touchstart',event=>{if(!busy&&list.scrollTop<=0&&event.touches.length===1)start={x:event.touches[0].clientX,y:event.touches[0].clientY};},{passive:true});
    list.addEventListener('touchmove',event=>{if(!start||busy)return;const dy=event.touches[0].clientY-start.y,dx=Math.abs(event.touches[0].clientX-start.x);if(dy<=0||dx>dy){start=null;return;}if(list.scrollTop>0)return;pull=Math.min(100,dy*.6);if(pull>8){event.preventDefault();const box=list.getBoundingClientRect();indicator.hidden=false;indicator.style.left=(box.left+box.width/2)+'px';indicator.style.top=(box.top+Math.min(40,pull/2))+'px';indicator.classList.toggle('youtube-refresh',list.id==='compilation-grid');indicator.style.transform='translateX(-50%) rotate('+pull*3+'deg)';}},{passive:false});
    async function finish(){start=null;if(pull<60||busy){pull=0;if(!busy)indicator.hidden=true;return;}busy=true;pull=0;indicator.classList.add('refreshing');try{await refresh();}finally{busy=false;indicator.classList.remove('refreshing');indicator.hidden=true;}}
    list.addEventListener('touchend',finish);list.addEventListener('touchcancel',()=>{start=null;pull=0;if(!busy)indicator.hidden=true;});
  }
  refreshGesture($('online-genres'),async()=>{const catalog=await requireOnlineCatalog();catalog.resetPreviews();await renderOnlineGenres();});
  refreshGesture($('online-list'),async()=>{if(onlineShowingSaved){renderOnlineList(onlinePlaylist.slice());return;}const search=window.dmLastOnlineSearch||{};await searchOnline(search.query||'',search.genre||'',!!search.netlabels,search.category||null);});
  refreshGesture($('compilation-grid'),async()=>{compilationLoaded=false;await loadCompilations(true);});
  async function retryCover(force=false){if(document.hidden||mode!=='local'||!presentation||presentation.coverUrl||presentation.thumbnailUrl||presentation.coverRetryDone||coverBusy||navigator.onLine===false)return;if(!force&&Date.now()-lastCoverTry<90000)return;lastCoverTry=Date.now();coverBusy=true;const track=presentation;try{coverCache.clear();await onlineCover(track,coverEpoch);if(track.coverUrl||track.thumbnailUrl)track.coverRetryDone=true;}finally{coverBusy=false;}}
  window.addEventListener('online',()=>retryCover(true));setInterval(()=>retryCover(),30000);
  for(const event of ['loadedmetadata','play','pause','ended'])audio.addEventListener(event,updateQuickActions);
  new MutationObserver(updateQuickActions).observe(document.body,{attributes:true,attributeFilter:['class']});
  armNativePolling();updateQuickActions();
  return {refreshPlayback:armNativePolling,get nativeActive(){return nativeActive;},get syncing(){return syncing;},nativeSnapshot,nativeCommand,acceptNativePlayback,requestBackgroundPlayback,releaseNativePlayback,updateQuickActions,centerStrip,scrollCurrent,markOnlineRows,onlineStarted(track){lastOnlineId=track.id;updateQuickActions();centerStrip();},retryCover};
})();
