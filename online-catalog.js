/* Public Audius and Internet Archive catalogues. No user key or account. */
window.DMOnlineCatalog=(()=>{
  const ios=()=>window.Capacitor?.getPlatform?.()==='ios'||document.documentElement.dataset.platform==='ios';
  async function nativeHttpGet(url,headers={}){
    const http=window.Capacitor?.Plugins?.CapacitorHttp;
    if(ios()&&typeof http?.request==='function'){
      const res=await http.request({url,method:'GET',headers,connectTimeout:10000,readTimeout:20000});
      if(res.status<200||res.status>=300)throw Error('HTTP '+res.status);
      if(typeof res.data==='string'){try{return JSON.parse(res.data);}catch{return res.data;}}return res.data;
    }
    if(ios()&&window.DMIOS){if((headers.Accept==='application/xml'||headers.Accept==='text/html')&&window.DMIOS.text)return window.DMIOS.text(url);if(window.DMIOS.json)return window.DMIOS.json(url);}
    const response=await DMCompat.fetchWithTimeout(url,{headers,cache:'no-store'},20000);if(!response.ok)throw Error('HTTP '+response.status);
    const body=await response.text();try{return JSON.parse(body);}catch{return body;}
  }
  function youtubeInitialData(html){
    const marker=String(html).match(/(?:var\s+ytInitialData|window\["ytInitialData"\]|ytInitialData)\s*=\s*/);if(!marker)throw Error('Catalogo YouTube non presente');
    const start=html.indexOf('{',marker.index+marker[0].length);let depth=0,quoted=false,escaped=false;
    for(let i=start;i<html.length;i++){const c=html[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0)return JSON.parse(html.slice(start,i+1));}throw Error('Catalogo YouTube incompleto');
  }
  function youtubeVideos(data){const videos=[],seen=new Set(),pending=[data];while(pending.length){const value=pending.pop();if(!value||typeof value!=='object')continue;const video=value.videoRenderer||value.gridVideoRenderer||value.videoWithContextRenderer;if(video&&/^[\w-]{11}$/.test(video.videoId||'')&&!seen.has(video.videoId)){seen.add(video.videoId);videos.push({id:video.videoId,title:video.title?.simpleText||video.title?.runs?.map(r=>r.text).join('')||'Video',thumbnail:'https://i.ytimg.com/vi/'+video.videoId+'/hqdefault.jpg'});}for(const key of Object.keys(value).reverse())if(typeof value[key]==='object')pending.push(value[key]);}return videos;}
  async function youtubeSearch(query){
    const page=await nativeHttpGet('https://www.youtube.com/results?search_query='+encodeURIComponent(query),{Accept:'text/html'});
    return {videos:youtubeVideos(youtubeInitialData(String(page)))};
  }
  async function youtubeCatalog(playlistId){
    const saved=await (await fetch('youtube-fallback.json')).json();
    if(!playlistId)try{const page=await nativeHttpGet('https://www.youtube.com/@DanceMusicRobDJ/videos',{Accept:'text/html'}),videos=youtubeVideos(youtubeInitialData(String(page)));if(videos.length)return {...saved,playlists:[],videos};}catch(error){console.warn('Catalogo canale: uso feed pubblico',error);}
    const xml=await nativeHttpGet('https://www.youtube.com/feeds/videos.xml?'+(playlistId?'playlist_id='+encodeURIComponent(playlistId):'channel_id='+encodeURIComponent(saved.channelId)),{Accept:'application/xml'});
    const doc=new DOMParser().parseFromString(String(xml),'application/xml');if(doc.querySelector('parsererror'))throw Error('Feed YouTube non valido');
    const videos=Array.from(doc.getElementsByTagName('entry')).map(entry=>{const id=entry.getElementsByTagNameNS('*','videoId')[0]?.textContent||'';return {id,title:entry.getElementsByTagName('title')[0]?.textContent||'Compilation',published:entry.getElementsByTagName('published')[0]?.textContent||'',thumbnail:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'};}).filter(video=>/^[\w-]{11}$/.test(video.id));
    return {...saved,playlists:[],videos};
  }
  const native=()=>document.documentElement.dataset.platform==='android';
  const proxy=url=>{if(!url||!/^https:\/\//i.test(url)||new URL(url,location.href).origin===location.origin)return url;return native()?'/api/public?url='+encodeURIComponent(url):url;};
  const requests=new Map();let sequence=0;
  window.dmOnlineCatalogResult=(id,ok,body)=>{const request=requests.get(String(id));if(!request)return;requests.delete(String(id));clearTimeout(request.timer);if(!ok){request.reject(Error(body||'Catalogo non disponibile'));return;}try{request.resolve(JSON.parse(body));}catch{request.reject(Error('Risposta del catalogo non valida'));}};
  function nativeJson(url){return new Promise((resolve,reject)=>{const id=String(++sequence),timer=setTimeout(()=>{requests.delete(id);reject(Error('Il catalogo non risponde. Riprova.'));},32000);requests.set(id,{resolve,reject,timer});try{window.AndroidMedia.fetchOnlineJson(id,url);}catch(error){requests.delete(id);clearTimeout(timer);reject(error);}});}
  async function json(url){if(ios())return nativeHttpGet(url,{Accept:'application/json'});if(native()&&typeof window.AndroidMedia?.fetchOnlineJson==='function')return nativeJson(url);let response;try{response=await DMCompat.fetchWithTimeout(proxy(url),{},18000);if(!response.ok)throw Error('HTTP '+response.status);}catch(error){if(native())throw error;response=await DMCompat.fetchWithTimeout('/api/public?url='+encodeURIComponent(url),{},18000);if(!response.ok)throw error;}return response.json();}
  const duration=value=>String(value||'').includes(':')?String(value).split(':').reduce((n,v)=>n*60+Number(v),0):Number(value)||0;
  const text=value=>(Array.isArray(value)?value.join(', '):String(value||'')).replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/&(?:amp|lt|gt|quot|apos|#39);/g,v=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"}[v]));
  const categoryGroups=[["Hit & Italia",["Trending","Musica Italiana","Pop Italiano","Cantautori Italiani","Dance Italiana","Hit Estate","Pop Internazionale","Top Charts"]],["Decenni & Revival",["60s Oldies","70s Disco & Funk","80s Pop & New Wave","80s Italo Disco","90s Dance & Eurodance","90s House Classics","90s Pop & Rock","2000s Dance & Pop","2010s Club Hits"]],["Dance, House & Club",["Dance","House","Deep House","Tech House","Progressive House","Vocal & Soulful House","Future House","Tropical House","Afro & Tribal House","Nu-Disco & Indie Dance","Electro","Electronic","EDM Festival","Hardstyle","Hardcore / Gabber","Happy Hardcore"]],["Techno, Trance & Bass",["Techno","Melodic Techno","Minimal Techno","Acid Techno","Trance","Psytrance","Uplifting Trance","Drum & Bass","Jungle","Dubstep","Future Bass","Trap","Breakbeat","Garage / UKG"]],["Latino & Caraibico",["Latin Hits","Salsa","Merengue","Bachata","Cha Cha Cha","Cumbia","Reggaeton","Dembow","Samba","Bossa Nova","Tango","Mariachi & Ranchera","Flamenco","Kizomba","Zouk"]],["Chill, Lounge & Strumentale",["Chill / Lounge","Downtempo","Ambient","Lo-Fi Beats","Meditation & Spa","Piano Solo","Classical","Opera","Acoustic & Unplugged","Soundtrack / Colonne Sonore","Workout & Gym Mix"]],["Urban, Rock, Jazz & World",["Hip-Hop / Rap","Old School Hip-Hop","R&B / Soul","Funk","Disco","Rock","Classic Rock","Hard Rock","Heavy Metal","Punk","Indie / Alternative","Jazz","Smooth Jazz","Blues","Country","Folk","Reggae","Dub","Ska","Afrobeats","Amapiano","World & Ethnic"]]];
  const official=new Set(['Electronic','Rock','Metal','Alternative','Hip-Hop/Rap','Experimental','Punk','Folk','Pop','Ambient','Soundtrack','World','Jazz','Acoustic','Funk','R&B/Soul','Classical','Reggae','Country','Blues','Latin','Lo-Fi','Dancehall','Techno','Trap','House','Tech House','Deep House','Disco','Electro','Jungle','Progressive House','Hardstyle','Trance','Future Bass','Future House','Tropical House','Downtempo','Drum & Bass','Dubstep']);
  const aliases={'Hip-Hop / Rap':'Hip-Hop/Rap','R&B / Soul':'R&B/Soul','Lo-Fi Beats':'Lo-Fi','Heavy Metal':'Metal','Indie / Alternative':'Alternative','Latin Hits':'Latin','Pop Internazionale':'Pop','Acoustic & Unplugged':'Acoustic','World & Ethnic':'World'};
  const categories=categoryGroups.flatMap(([group,titles])=>titles.map(title=>{
    const id=title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),exact=aliases[title]||title;let genre=official.has(exact)?exact:'',query=genre?'':title.replace(/\s*[&/]\s*/g,' '),decade=0;
    if(title==='Trending')query='';
    if(group==='Decenni & Revival'){const match=title.match(/^(\d+)s/);if(match){decade=Number(match[1]);if(decade<100)decade+=1900;}genre=/rock|oldies/i.test(title)?'Rock':/pop.*new|pop.*rock/i.test(title)?'Pop':'Electronic';}
    if(title==='Dance')genre='Electronic';if(title==='Dance Italiana'){genre='Electronic';query='italo dance';}
    if(title==='Pop Italiano'){genre='Pop';query='italian pop';}
    if(title==='Chill / Lounge'){genre='Downtempo';query='lounge';}
    if(/House/.test(title)&&!genre)genre='House';if(/Techno/.test(title)&&!genre)genre='Techno';if(/trance/i.test(title)&&!genre)genre='Trance';
    if(['Reggaeton','Salsa','Merengue','Bachata','Cumbia','Cha Cha Cha','Dembow','Samba','Bossa Nova','Tango','Mariachi & Ranchera','Flamenco'].includes(title))genre='Latin';
    return {id,title,group,genre,query,decade,netlabels:false,rejectRap:group==='Decenni & Revival'||group==='Dance, House & Club',keywords:group==='Decenni & Revival'?title.replace(/^\d+s\s*/,'').toLowerCase().split(/[^a-z]+/).filter(v=>v.length>2):[]};
  }));
  function illustratedCover(category){
    const i=categories.findIndex(c=>c.id===category.id),h=(i*137.5)%360,xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
    const words=category.title.split(' '),lines=[''];for(const word of words){if((lines[lines.length-1]+' '+word).length>22)lines.push(word);else lines[lines.length-1]+=(lines[lines.length-1]?' ':'')+word;}
    const glyph=i%3===0?'<circle cx="400" cy="320" r="190" fill="#090817" stroke="#fff" stroke-opacity=".6" stroke-width="6"/><circle cx="400" cy="320" r="140" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="28"/><circle cx="400" cy="320" r="50" fill="hsl('+h+',80%,62%)"/>':i%3===1?Array.from({length:11},(_,n)=>'<rect x="'+(150+n*46)+'" y="'+(180+Math.sin(n*.8)*70)+'" width="26" height="'+(200-Math.sin(n*.8)*140)+'" rx="13" fill="#fff" opacity="'+(.35+n*.05)+'"/>').join(''):'<circle cx="400" cy="300" r="180" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="400" cy="300" rx="85" ry="180" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4"/><ellipse cx="400" cy="300" rx="180" ry="75" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4"/>';
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="hsl('+h+',65%,35%)"/><stop offset="1" stop-color="#10071f"/></linearGradient></defs><rect width="800" height="800" fill="url(#b)"/><circle cx="720" cy="60" r="270" fill="hsl('+((h+90)%360)+',90%,65%)" opacity=".15"/>'+glyph+'<rect y="540" width="800" height="260" fill="#0c0617" opacity=".75"/><text x="52" y="588" fill="#e6c6ff" font-size="20" font-family="sans-serif">DM AUDIO · '+xml(category.group.toUpperCase())+'</text>'+lines.map((l,n)=>'<text x="52" y="'+(652+n*52)+'" fill="white" font-size="43" font-weight="700" font-family="sans-serif">'+xml(l)+'</text>').join('')+'</svg>';return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  let realCovers={};try{realCovers=JSON.parse(localStorage.getItem('dm-genre-real-covers')||'{}');}catch{}
  function realCover(category){return realCovers[category.id]||null;}
  function saveRealCover(category,track,image){if(realCovers[category.id])return;const entry={url:track.coverUrl,thumbnailUrl:track.thumbnailUrl||'',id:track.id};try{const canvas=document.createElement('canvas');canvas.width=canvas.height=192;canvas.getContext('2d').drawImage(image,0,0,192,192);entry.data=canvas.toDataURL('image/jpeg',.72);}catch{}realCovers[category.id]=entry;try{localStorage.setItem('dm-genre-real-covers',JSON.stringify(realCovers));}catch{delete entry.data;try{localStorage.setItem('dm-genre-real-covers',JSON.stringify(realCovers));}catch{}}}
  function resetPreviews(){realCovers={};savedPreviews={};previewCache.clear();discoveryPromise=null;localStorage.removeItem('dm-genre-real-covers');localStorage.removeItem('dm-genre-previews-v2');}
  let audiusHost='',discoveryPromise;
  const previewCache=new Map();let savedPreviews={};try{savedPreviews=JSON.parse(localStorage.getItem('dm-genre-previews-v2')||'{}');}catch{}
  async function providers(){if(!discoveryPromise)discoveryPromise=json('https://api.audius.co').then(result=>(Array.isArray(result.data)?result.data:[]).filter(url=>typeof url==='string'&&/^https:\/\//.test(url)).map(url=>new URL(url).origin)).catch(()=>[]);return discoveryPromise;}
  async function audiusRequest(path){
    const nodes=await providers(),candidates=[...new Set([audiusHost,...nodes,'https://discoveryprovider.audius.co','https://api.audius.co'].filter(Boolean))];let error;
    for(const host of candidates.slice(0,4))try{const result=await json(host+path);if(!Array.isArray(result.data))throw Error('Risposta Audius non valida');audiusHost=host;return {result,host};}catch(e){error=e;}
    discoveryPromise=null;throw error||Error('Audius non disponibile');
  }
  async function audius(query,genre,limit=30){
    const path='/v1/tracks/'+(query?'search?query='+encodeURIComponent(query):'trending?time='+(genre?'allTime':'week'))+'&limit='+limit+'&app_name=DMPlayer'+(genre?'&genre='+encodeURIComponent(genre):'');
    const {result:data,host}=await audiusRequest(path);
    return (data.data||[]).filter(t=>t.id&&t.is_streamable!==false&&!t.is_stream_gated&&!t.is_gated).map(t=>{
      const art=t.artwork||{},download=t.download||{},conditions=t.download_conditions;
      const downloadable=!!(t.is_downloadable||t.downloadable||download.is_downloadable)&&!t.is_download_gated&&(!conditions||Object.keys(conditions).length===0);
      return {id:'audius:'+t.id,title:text(t.title),artist:text(t.user?.name)||'',album:'',duration:duration(t.duration),genre:t.genre||'',source:'Audius',format:'MP3',
        thumbnailUrl:art['150x150']||art['_150x150']||art['480x480']||art['_480x480']||'',
        coverUrl:art['1000x1000']||art['_1000x1000']||art['480x480']||art['_480x480']||art['150x150']||'',url:host+'/v1/tracks/'+encodeURIComponent(t.id)+'/stream?app_name=DMPlayer',
        downloadUrl:downloadable?host+'/v1/tracks/'+encodeURIComponent(t.id)+'/download?app_name=DMPlayer&original=false':'',sourceUrl:/^https:\/\//.test(t.permalink||'')?t.permalink:'https://audius.co'+(t.permalink||'')};
    });
  }
  function archiveQuery(query,netlabels,category){
    const terms=String(query||'').replace(/["():\\]/g,' ').trim().split(/\s+/).filter(Boolean).map(t=>'"'+t+'"').join(' AND ');
    const decade=category?.decade;
    const decadeQuery=decade?'(year:['+decade+' TO '+(decade+9)+'] OR "'+decade+'s" OR "'+String(decade).slice(-2)+'s")':'';const specific=decadeQuery?decadeQuery+(category?.keywords?.length?' AND ('+category.keywords.map(k=>'"'+k+'"').join(' OR ')+')':''):terms;
    return 'mediatype:audio AND (licenseurl:*creativecommons.org* OR licenseurl:*publicdomain*)'+(netlabels?' AND collection:netlabels':'')+(specific?' AND ('+specific+')':'');
  }
  async function archive(query,netlabels=false,onUpdate,category){
    const search=archiveQuery(query,netlabels,category);
    const results=await json('https://archive.org/advancedsearch.php?q='+encodeURIComponent(search)+'&fl[]=identifier&fl[]=title&fl[]=creator&rows=10&output=json');
    if(!Array.isArray(results.response?.docs))throw Error('Ricerca Archive.org non disponibile');
    const docs=results.response?.docs||[],rows=[];let cursor=0,readableItems=0;
    await Promise.all([0,1,2].map(async()=>{while(cursor<docs.length){const doc=docs[cursor++];try{
      const item=await json('https://archive.org/metadata/'+encodeURIComponent(doc.identifier));const meta=item.metadata||{};
      readableItems++;
      if(item.is_dark||item.is_restricted||meta.access_restricted===true||String(meta.access_restricted)==='true')continue;
      const license=text(meta.licenseurl);if(!/creativecommons\.org|publicdomain/i.test(license))continue;
      const seen=new Set(),files=(item.files||[]).filter(f=>!f.private&&/\.(mp3|ogg|wav|flac)$/i.test(f.name||''));
      files.sort((a,b)=>['mp3','ogg','flac','wav'].indexOf(a.name.split('.').pop().toLowerCase())-['mp3','ogg','flac','wav'].indexOf(b.name.split('.').pop().toLowerCase()));
      for(const f of files){const key=(f.original||f.name).replace(/(?:_vbr)?\.[^.]+$/,'');if(seen.has(key))continue;seen.add(key);
        const url='https://archive.org/download/'+encodeURIComponent(doc.identifier)+'/'+f.name.split('/').map(encodeURIComponent).join('/');
        rows.push({id:'archive:'+doc.identifier+':'+f.name,title:text(f.title)||f.name.replace(/\.[^.]+$/,''),artist:text(f.creator||meta.creator||doc.creator),album:text(meta.title||doc.title),
          duration:duration(f.length||f.duration),genre:text(f.genre||meta.subject||''),format:f.name.split('.').pop().toUpperCase(),source:'Archive.org',licenseUrl:license,
          coverUrl:'https://archive.org/services/img/'+encodeURIComponent(doc.identifier),url,downloadUrl:url,sourceUrl:'https://archive.org/details/'+encodeURIComponent(doc.identifier)});
      }
      if(onUpdate)onUpdate(rows.slice());
    }catch(error){console.warn('Archive.org',doc.identifier,error.message);}}}));if(docs.length&&!readableItems)throw Error('Metadati Archive.org temporaneamente non disponibili');return rows;
  }
  async function search(query,genre,netlabels,onUpdate,category){
    const partials=[[],[]],notify=(i,rows)=>{rows=rows.filter(t=>!category?.rejectRap||!/\b(hip[- ]?hop|rap|trap)\b/i.test([t.genre,t.title].join(' ')));partials[i]=rows;if(onUpdate)onUpdate(partials[0].concat(partials[1]));};
    const outcomes=await Promise.all([netlabels?Promise.resolve([]):audius(query,genre),archive(query||genre||'',netlabels,rows=>notify(1,rows),category)].map((p,i)=>p.then(value=>{notify(i,value);return {status:'fulfilled',value};},reason=>({status:'rejected',reason}))));
    const tracks=outcomes.flatMap(r=>r.status==='fulfilled'?r.value:[]).filter(t=>!category?.rejectRap||!/\b(hip[- ]?hop|rap|trap)\b/i.test([t.genre,t.title].join(' '))),errors=outcomes.filter(r=>r.status==='rejected').map(r=>r.reason.message);
    if(!tracks.length&&errors.length)throw Error('Cataloghi temporaneamente non disponibili. Riprova con Internet attivo.');return {tracks,partial:errors.length>0};
  }
  async function archivePreviews(category){
    const search=archiveQuery(category.query||category.genre,category.netlabels,category);
    const result=await json('https://archive.org/advancedsearch.php?q='+encodeURIComponent(search)+'&fl[]=identifier&fl[]=title&rows=8&output=json');
    return (result.response?.docs||[]).map(item=>({id:'archive:'+item.identifier,title:item.title,coverUrl:'https://archive.org/services/img/'+encodeURIComponent(item.identifier)}));
  }
  function previews(category=categories[0]){
    const found=realCover(category);if(found)return Promise.resolve([{id:found.id,coverUrl:found.data||found.url,thumbnailUrl:found.data||found.thumbnailUrl,locked:true}]);
    const key=category.id,cached=savedPreviews[key];
    if(cached&&Date.now()-cached.updatedAt<24*3600000&&Array.isArray(cached.tracks)&&cached.tracks.length)return Promise.resolve(cached.tracks);
    if(!previewCache.has(key))previewCache.set(key,(category.netlabels||category.decade?archivePreviews(category):audius(category.query,category.genre,8).then(rows=>rows.some(t=>t.coverUrl)?rows:archivePreviews(category)).catch(()=>archivePreviews(category)))
      .then(tracks=>{const images=tracks.filter(t=>t.coverUrl);if(images.length){savedPreviews[key]={updatedAt:Date.now(),tracks:images.map(({id,title,thumbnailUrl,coverUrl})=>({id,title,thumbnailUrl,coverUrl}))};try{localStorage.setItem('dm-genre-previews-v2',JSON.stringify(savedPreviews));}catch{}}else previewCache.delete(key);return images;})
      .catch(()=>{previewCache.delete(key);return [];}));return previewCache.get(key);
  }
  // LIVE artwork only: sequential providers, validated images and a bounded cache.
  const liveCoverJobs=new Map();let liveCoverSaved={};
  try{const value=JSON.parse(localStorage.getItem('dm-live-cover-cache-v2')||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))liveCoverSaved=value;}catch{}
  const liveClean=value=>text(value).replace(/\([^)]*(?:radio\s*edit|original\s*mix|extended\s*mix|remaster(?:ed)?|official|feat\.?|ft\.?)[^)]*\)/gi,' ').replace(/\[[^\]]*(?:radio\s*edit|original\s*mix|extended\s*mix|remaster(?:ed)?|official|feat\.?|ft\.?)[^\]]*\]/gi,' ').replace(/['’]\d{2}\b/g,'').replace(/\s+(?:feat\.?|ft\.?|vs\.?)\s+.*$/i,'').replace(/\s+/g,' ').trim();
  const liveMainArtist=value=>liveClean(value).split(/\s+(?:vs\.?|feat\.?|ft\.?)\s+/i)[0].trim();
  const liveNormalize=value=>liveClean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const liveCoverKey=(artist,title)=>liveNormalize(artist)+'|'+liveNormalize(title);
  function saveLiveCoverCache(){try{const keys=Object.keys(liveCoverSaved);while(keys.length>128)delete liveCoverSaved[keys.shift()];localStorage.setItem('dm-live-cover-cache-v2',JSON.stringify(liveCoverSaved));}catch{}}
  function forgetLiveCover(artist,title){const key=liveCoverKey(artist,title);delete liveCoverSaved[key];for(const jobKey of liveCoverJobs.keys())if(jobKey===key||jobKey.startsWith(key+'|excluded|'))liveCoverJobs.delete(jobKey);saveLiveCoverCache();}
  function validLiveImage(address){if(!/^https:\/\//i.test(String(address||'')))return Promise.resolve(false);return new Promise(resolve=>{
    const image=new Image(),timer=setTimeout(()=>finish(false),12000);let finished=false;
    function finish(ok){if(finished)return;finished=true;clearTimeout(timer);image.onload=image.onerror=null;resolve(ok);}
    image.crossOrigin='anonymous';image.onload=()=>finish(image.naturalWidth>0&&image.naturalHeight>0);image.onerror=()=>finish(false);image.src=proxy(address);
  });}
  function lookupLiveCover(artist,title,options={}){
    const key=liveCoverKey(artist,title);if(!String(artist||'').trim()||!String(title||'').trim())return Promise.resolve(null);
    const excluded=new Set(Array.isArray(options.exclude)?options.exclude:[]),jobKey=key+'|excluded|'+JSON.stringify([...excluded].sort());
    if(liveCoverJobs.has(jobKey))return liveCoverJobs.get(jobKey);
    const job=(async()=>{
      const saved=liveCoverSaved[key];if(saved&&saved.expires>Date.now()){if(saved.miss)return null;if(!excluded.has(saved.url)&&await validLiveImage(saved.url))return saved;}delete liveCoverSaved[key];
      const main=liveMainArtist(artist),clean=liveClean(title),targetTitle=liveNormalize(title),targetArtist=liveNormalize(main),checked=new Set(excluded);
      async function pick(rows,source,broad=false){
        if(!Array.isArray(rows))return null;
        const candidates=rows.map(row=>({url:typeof row.artworkUrl100==='string'?row.artworkUrl100.replace(/^http:/,'https:').replace(/\d+x\d+[^/]*\.(?:jpg|png)(?:\?.*)?$/i,'600x600bb.jpg'):row.album?.cover_xl||row.album?.cover_big||'',title:row.trackName||row.title||'',artist:row.artistName||row.artist?.name||'',album:row.collectionName||row.album?.title||''}));
        for(const row of candidates){const rowTitle=liveNormalize(row.title),rowArtist=liveNormalize(row.artist);row.titleScore=targetTitle&&(rowTitle===targetTitle?8:rowTitle.includes(targetTitle)||targetTitle.includes(rowTitle)&&rowTitle?5:0);row.artistScore=targetArtist&&(rowArtist===targetArtist?4:rowArtist.includes(targetArtist)||targetArtist.includes(rowArtist)&&rowArtist?2:0);row.score=row.titleScore+row.artistScore+(/single/i.test(row.album)?.25:0);}
        candidates.sort((a,b)=>b.score-a.score);
        for(const row of candidates.slice(0,5))if(/^https:\/\//i.test(row.url)&&!checked.has(row.url)&&(broad?(row.titleScore>=5||row.artistScore>=4):(row.titleScore>=5&&row.artistScore>=2))){
          checked.add(row.url);if(!await validLiveImage(row.url))continue;
          const result={url:row.url,source,expires:Date.now()+30*86400000};liveCoverSaved[key]=result;saveLiveCoverCache();return result;
        }return null;
      }
      async function itunes(term,broad=false){if(!term)return null;try{const result=await json('https://itunes.apple.com/search?'+new URLSearchParams({term,media:'music',entity:'song',limit:'8'}));return await pick(result.results||[],'Apple Music / iTunes',broad);}catch{return null;}}
      // 1. iTunes: original metadata first, then the cleaned artist/title.
      let found=await itunes(artist+' '+title);if(found)return found;
      if((main+' '+clean)!==(artist+' '+title)){found=await itunes(main+' '+clean);if(found)return found;}
      // 2. Deezer: do not contact it after a valid iTunes cover.
      try{const result=await json('https://api.deezer.com/search?'+new URLSearchParams({q:main+' '+clean,limit:'8'}));found=await pick(result.data||[],'Deezer');if(found)return found;}catch{}
      // 3. Broader title/main artist searches, still requiring a relevant match.
      found=await itunes(clean,true);if(found)return found;
      found=await itunes(main,true);if(found)return found;
      liveCoverSaved[key]={miss:true,expires:Date.now()+300000};saveLiveCoverCache();return null;
    })();liveCoverJobs.set(jobKey,job);
    job.finally(()=>{if(liveCoverJobs.get(jobKey)===job)liveCoverJobs.delete(jobKey);}).catch(()=>{});
    while(liveCoverJobs.size>128)liveCoverJobs.delete(liveCoverJobs.keys().next().value);
    return job;
  }
  function autoCategories(){return categories.map(category=>({...category,
    archiveQuery:archiveQuery(category.query||category.genre||'',category.netlabels,category),
    audiusPath:'/v1/tracks/'+(category.query?'search?query='+encodeURIComponent(category.query):'trending?time='+(category.genre?'allTime':'week'))+'&limit=30&app_name=DMPlayer'+(category.genre?'&genre='+encodeURIComponent(category.genre):'')
  }));}
  return {nativeHttpGet,youtubeCatalog,youtubeSearch,search,proxy,previews,categories,illustratedCover,realCover,saveRealCover,resetPreviews,lookupLiveCover,forgetLiveCover,autoCategories};
})();
