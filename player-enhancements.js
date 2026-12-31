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
  function receiveNativeSnapshot(data){
    // A paused previous source must not reclaim the page while YouTube owns the view.
    if(mode==='stream'&&streamingSection==='compilations'&&data?.id&&!data.playing)return;
    if(!data||!data.id||data.state===1||data.state===7){
      if(nativeActive){nativeActive=false;snapshot=null;playIcon(false);audioVisualizer.setNativePlayback(null);}return;
    }
    const now=Date.now();if(data.playing&&data.updatedAt)data.position=Math.min(data.duration||Infinity,data.position+Math.max(0,now-data.updatedAt)/1000);data.updatedAt=now;
    const signature=[data.id,data.title,data.artist,data.coverUrl,data.network,data.live].join('|'),changed=!snapshot||snapshot.id!==data.id||signature!==snapshot.presentationSignature;
    data.presentationSignature=signature;nativeActive=true;snapshot=data;syncing=true;if(!audio.paused)audio.pause();
    try{
      // Rebuild presentation only. Never call setMode/load/play for the native owner.
      const desired=data.network?'stream':'local',section=data.live?'live':'explore';
      if(mode!==desired||(desired==='stream'&&streamingSection!==section)){
        audio.pause();if(androidStream)androidStream.stop();clearInterval(timer);timer=0;epoch++;mode=desired;streamingSection=section;
        document.body.classList.toggle('streaming',mode==='stream');document.body.classList.remove('show-compilations','youtube-playing','explore-browser');
        document.body.classList.toggle('explore-theme',mode==='stream'&&!data.live);document.body.classList.toggle('online-playing',mode==='stream'&&!data.live);
        $('streaming-menu').hidden=mode!=='stream';$('live-settings').hidden=!data.live;$('stream-compilations').hidden=true;$('online-browser').hidden=true;$('online-player-bar').hidden=true;
        $('local').setAttribute('aria-pressed',String(mode==='local'));$('stream').setAttribute('aria-pressed',String(mode==='stream'));
        $('stream-live').setAttribute('aria-pressed',String(!!data.live));$('stream-compilation').setAttribute('aria-pressed','false');$('stream-explore').setAttribute('aria-pressed',String(mode==='stream'&&!data.live));
        $('streaming-artwork').hidden=!data.live;
        for(const id of ['prev','next','seek','playback-mode'])$(id).disabled=!!data.live;
        libraryView='playlist';libraryGroup=null;
        if(data.live){if(data.url)recasterBase=normalizeLiveBaseUrl(data.url);startLiveMetadataPolling();}
      }
      if(!data.network){
        const found=tracks.findIndex(track=>track.id===data.id);if(found>=0){index=found;if(changed)present(tracks[found]);}
        else if(changed)present({id:data.id,title:data.title,artist:data.artist,duration:data.duration,file:{name:data.name||data.title,size:data.size||0},url:location.origin+'/local-audio/'+encodeURIComponent(data.id),coverUrl:data.coverUrl||''});
      }else if(data.live){
        if(changed){streamTrack={...streamTrack,id:data.id,title:data.title,artist:data.artist,duration:data.duration,coverUrl:data.coverUrl||streamTrack?.coverUrl||''};document.body.classList.add('live-ready');present(streamTrack);}
      }else if(changed){onlineCurrent=onlineQueue.find(track=>track.id===data.id)||{id:data.id,title:data.title,artist:data.artist,duration:data.duration,url:data.url,coverUrl:data.coverUrl};lastOnlineId=data.id;present(onlineCurrent);centerStrip();}
      audioVisualizer.setNativePlayback(data);
      if(changed){render();updateLayout();}
      updateOnlinePreviewButtons();playIcon(data.playing);$('elapsed').textContent=time(data.position);$('duration').textContent=data.duration>0?time(data.duration):data.live?'LIVE':'0:00';$('seek').value=data.duration>0?data.position/data.duration*100:0;
      updateQuickActions();window.dispatchEvent(new Event('dm-native-position'));
    }finally{syncing=false;}
  }
  function pollNative(){
    if(!IS_ANDROID_APP||!window.AndroidMedia?.nativePlaybackState)return;
    try{receiveNativeSnapshot(JSON.parse(AndroidMedia.nativePlaybackState()));}catch(error){console.warn('Ripristino playback nativo',error);}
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
  function armNativePolling(){clearInterval(nativeTimer);nativeTimer=0;if(!document.hidden){pollNative();nativeTimer=setInterval(()=>{if(nativeActive)pollNative();},200);}}
  function resumeVisible(){if(document.hidden){if(audio.paused)audioVisualizer.suspendProcessing();}else if(!audio.paused)audioVisualizer.prepare().catch(()=>{});armNativePolling();}
  document.addEventListener('visibilitychange',resumeVisible);window.addEventListener('focus',resumeVisible);window.addEventListener('pageshow',resumeVisible);window.addEventListener('dm:app-resumed',resumeVisible);document.addEventListener('DOMContentLoaded',resumeVisible);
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
  setTimeout(()=>{armNativePolling();updateQuickActions();},0);
  return {receiveNativeSnapshot,refreshPlayback:armNativePolling,get nativeActive(){return nativeActive;},get syncing(){return syncing;},nativeSnapshot,nativeCommand,acceptNativePlayback,requestBackgroundPlayback,releaseNativePlayback,updateQuickActions,centerStrip,scrollCurrent,markOnlineRows,onlineStarted(track){lastOnlineId=track.id;updateQuickActions();centerStrip();},retryCover};
})();
