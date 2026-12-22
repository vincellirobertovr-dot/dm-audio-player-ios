const {test,expect}=require('@playwright/test');
test('Compilation mostra due colonne, apre iframe ufficiale e lo rimuove tornando alla griglia o al locale',async({page})=>{
 const catalog=require('./youtube-fallback.json');await page.route('**/api/youtube',r=>r.fulfill({json:{...catalog,source:'live'}}));await page.route('https://i.ytimg.com/**',r=>r.fulfill({contentType:'image/jpeg',path:'assets/cover.jpg'}));
 await page.route('https://www.youtube-nocookie.com/embed/**',r=>r.fulfill({contentType:'text/html',body:'<p>Official player test fixture</p>'}));await page.route('**/recaster/metadata',r=>r.fulfill({json:{title:'Diretta',artist:'DM'}}));await page.route('**/recaster/audio',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await page.click('#stream');await page.click('#stream-compilation');await expect(page.locator('.compilation-tile')).toHaveCount(catalog.videos.length);
 const first=await page.locator('.compilation-tile').nth(0).boundingBox(),second=await page.locator('.compilation-tile').nth(1).boundingBox(),third=await page.locator('.compilation-tile').nth(2).boundingBox();expect(first.y).toBe(second.y);expect(second.x).toBeGreaterThan(first.x);expect(third.y).toBeGreaterThan(first.y);
 await page.locator('.compilation-tile').first().click();const frame=page.locator('#youtube-container iframe');await expect(frame).toHaveAttribute('src',new RegExp('https://www.youtube-nocookie.com/embed/'+catalog.videos[0].id+'\\?autoplay=1'));await expect(frame).toHaveAttribute('allow',/autoplay; encrypted-media/);await expect(frame).toBeInViewport();expect(await page.evaluate(()=>audio.paused)).toBe(true);
 await page.click('#youtube-back');await expect(frame).toHaveCount(0);await page.locator('.compilation-tile').nth(1).click();await page.click('#local');await expect(frame).toHaveCount(0);await expect(page.locator('#streaming-menu')).toBeHidden();await expect(page.locator('.transport button')).toHaveCount(6);
});
test('Android usa il player isolato, aggiorna la geometria e conserva la griglia offline',async({page})=>{
 const catalog=require('./youtube-fallback.json');await page.addInitScript(catalog=>{localStorage.setItem('dm-youtube-catalog',JSON.stringify(catalog));window.playerCalls=[];window.closedPlayers=0;window.channelOpened=false;window.AndroidMedia={library:()=> '[]',catalog:()=>{},playback:()=>{},youtubePlayer:json=>playerCalls.push(JSON.parse(json)),closeYouTubePlayer:()=>closedPlayers++,openYouTube:()=>channelOpened=true};},catalog);
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});await page.route('**/api/youtube',r=>r.abort());await page.route('https://i.ytimg.com/**',r=>r.fulfill({contentType:'image/jpeg',path:'assets/cover.jpg'}));
 await page.goto('/');await page.click('#stream');await page.click('#stream-compilation');await expect(page.locator('.compilation-tile')).toHaveCount(catalog.videos.length);await expect(page.locator('#compilation-status')).toContainText('Internet');await page.locator('.compilation-tile').first().click();await expect.poll(()=>page.evaluate(()=>playerCalls.length)).toBeGreaterThan(0);expect(await page.evaluate(()=>playerCalls[0].videoId)).toBe(catalog.videos[0].id);await expect(page.locator('#youtube-container iframe')).toHaveCount(0);
 await page.setViewportSize({width:915,height:412});await expect.poll(()=>page.evaluate(()=>playerCalls[playerCalls.length-1].viewportWidth)).toBe(915);await page.click('#youtube-back');expect(await page.evaluate(()=>closedPlayers)).toBeGreaterThan(0);await page.click('#stream-channel');expect(await page.evaluate(()=>channelOpened)).toBe(true);await page.screenshot({path:'test-results/compilation-grid-landscape.png'});
});
test('pagina Streaming salva e pausa il locale, mostra il cubo verde e ripristina brano e sfondo',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const calls=[];page.on('request',r=>{if(r.url().includes('/recaster/'))calls.push(r.url());});
 await page.addInitScript(()=>{window.AndroidMedia={library:()=>JSON.stringify([{id:'local:scene',name:'Locale.mp3',title:'Locale',artist:'Artista',duration:10000,coverUrl:'assets/cover.jpg'}]),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},savePlaybackResume:json=>localStorage.setItem('test-native-scene',json)};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>{const bytes=stereoWav().buffer,m=(r.request().headers().range||'').match(/bytes=(\d+)-(\d*)/);if(m){const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;return r.fulfill({status:206,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length},body:bytes.subarray(start,end+1)});}return r.fulfill({contentType:'audio/wav',headers:{'Accept-Ranges':'bytes'},body:bytes});});
 await page.goto('/');await page.click('#play');await page.evaluate(()=>audio.currentTime=2.75);await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeGreaterThanOrEqual(2.75);
 const cover=await page.locator('#cover').getAttribute('src');await page.click('#stream');expect(await page.evaluate(()=>audio.paused)).toBe(true);await expect(page.locator('#play')).toHaveAttribute('aria-label','Riproduci');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('test-native-scene')));expect(saved.lastTrackKey).toBe('local:scene');expect(saved.lastPosition).toBeGreaterThanOrEqual(2.75);
 await expect(page.locator('#streaming-artwork')).toBeVisible();await expect(page.locator('.streaming-word')).toHaveText('STREAMING');await expect(page.locator('#streaming-artwork .face')).toHaveCount(6);
 expect(await page.locator('#app-backdrop').evaluate(e=>getComputedStyle(e).opacity)).toBe('0');expect(await page.locator('#app-backdrop-previous').evaluate(e=>getComputedStyle(e).opacity)).toBe('0');
 await expect(page.locator('#intro')).toHaveCount(0);await page.screenshot({path:'test-results/streaming-stage-v40.png'});
 await page.setViewportSize({width:915,height:412});await expect(page.locator('.streaming-word')).toBeInViewport();await page.screenshot({path:'test-results/streaming-landscape-v40.png'});
 await page.click('#local');await expect(page.locator('#streaming-artwork')).toBeHidden();await expect(page.locator('#title')).toHaveText('Locale');await expect(page.locator('#cover')).toHaveAttribute('src',cover);
 await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeCloseTo(saved.lastPosition,1);expect(await page.evaluate(()=>audio.paused)).toBe(true);
 await expect.poll(()=>page.locator('#app-backdrop').evaluate(e=>Number(getComputedStyle(e).opacity))).toBeGreaterThan(.3);await expect.poll(()=>page.evaluate(()=>document.getElementById('app-backdrop').src===document.getElementById('cover').src)).toBe(true);
 await page.click('#stream');await page.click('#stream');await page.click('#local');await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeCloseTo(saved.lastPosition,1);expect(calls).toEqual([]);expect(errors).toEqual([]);
});
test('spettro sospeso, neon interno reattivo e testi secondari leggibili',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const v=audioVisualizer,rects=[],original=v.ctx.fillRect;Object.defineProperty(v,'active',{value:true,configurable:true});v.frequency.fill(255);
  v.ctx.fillRect=function(...args){rects.push(args);return original.apply(this,args);};v.coverSpectrum();
  const bright={shadow:getComputedStyle(v.panel).boxShadow,inner:getComputedStyle(v.panel,'::after').boxShadow,opacity:getComputedStyle(v.panel,'::after').opacity};
  v.ctx.fillRect=original;delete v.active;v.refresh();
  return {rects,size:v.size,bright,idle:{shadow:getComputedStyle(v.panel).boxShadow,inner:getComputedStyle(v.panel,'::after').boxShadow,opacity:getComputedStyle(v.panel,'::after').opacity},imageShadow:getComputedStyle(v.coverImage).boxShadow};
 });
 expect(result.rects).toHaveLength(48);for(const r of result.rects)expect(r[1]+r[3]).toBeCloseTo(result.size*.90,5);expect(result.rects[0][0]).toBeCloseTo(result.size*.10,5);expect(result.rects[47][0]+result.rects[47][2]).toBeCloseTo(result.size*.90-2,5);
 expect(result.bright.shadow).toBe('none');expect(result.idle.shadow).toBe('none');expect(Number(result.bright.opacity)).toBeGreaterThan(0);expect(Number(result.idle.opacity)).toBe(0);expect(result.bright.inner).not.toBe(result.idle.inner);expect(result.imageShadow).toBe('none');
 for(const viewport of [{width:360,height:740},{width:915,height:412}]){
  await page.setViewportSize(viewport);
  for(const [id,size] of [['artist',15],['credits',12],['cover-credit',12],['elapsed',13],['duration',13]])expect(await page.locator('#'+id).evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBe(size);
  expect(await page.locator('#title').evaluate(e=>getComputedStyle(e).fontSize)).toBe(viewport.width<viewport.height?'24px':'22px');
 }
});
test('tutti gli analizzatori mantengono geometria della cover senza bordi e con vetro trasparente',async({page})=>{
 await page.goto('/');
 for(const viewport of [{width:360,height:740},{width:412,height:915},{width:915,height:412},{width:1024,height:768}]){
  await page.setViewportSize(viewport);await page.evaluate(()=>{audioVisualizer.mode=0;audioVisualizer.updateMode();updateLayout();});
  const cover=await page.locator('#visual-panel').boundingBox();
  for(let mode=1;mode<=6;mode++){
   await page.evaluate(mode=>{audioVisualizer.mode=mode;audioVisualizer.updateMode();updateLayout();},mode);
   expect(await page.locator('#visual-panel').boundingBox()).toEqual(cover);expect(await page.locator('#audio-visual').boundingBox()).toEqual(cover);
   const style=await page.locator('#visual-panel').evaluate(e=>{const s=getComputedStyle(e);return {border:s.borderTopWidth,background:s.backgroundColor,backdrop:s.backdropFilter||s.webkitBackdropFilter};});
   expect(style).toEqual({border:'0px',background:'rgba(10, 18, 32, 0.25)',backdrop:'blur(8px)'});
  }
 }
});
test('geometria copertina identica al layout estratto dall’APK v0.1.28',async({page,browser})=>{
 const fs=require('node:fs');const css=fs.readFileSync('test-fixtures/v0.1.28-style.css','utf8');const html=fs.readFileSync('test-fixtures/v0.1.28-index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>');
 const reference=await browser.newPage();await page.goto('/');
 try{for(const viewport of [{width:360,height:740},{width:412,height:915},{width:915,height:412},{width:1024,height:768}]){
  await reference.setViewportSize(viewport);await reference.setContent(html);await page.setViewportSize(viewport);await page.evaluate(()=>updateLayout());
  const expected=await reference.locator('#visual-panel').boundingBox(),actual=await page.locator('#visual-panel').boundingBox();
  for(const key of ['x','y','width','height'])expect(Math.abs(actual[key]-expected[key]),JSON.stringify({viewport,key,actual,expected})).toBeLessThan(1);
  const referenceImage=await reference.locator('#cover').boundingBox(),image=await page.locator('#cover').boundingBox();for(const key of ['x','y','width','height'])expect(Math.abs(image[key]-referenceImage[key]),'Image '+key).toBeLessThan(1);
 }}finally{await reference.close();}
});
test('alone morbido solo sulla cover, posizione alta comune ai VU e versione visibile',async({page})=>{
 await page.goto('/');await expect(page.locator('#app-version')).toHaveText('v'+require('./package.json').version);await expect(page.locator('#app-version')).toBeInViewport();expect(await page.locator('#app-version').evaluate(e=>getComputedStyle(e).pointerEvents)).toBe('none');
 for(const viewport of [{width:360,height:740},{width:412,height:915}]){
  await page.setViewportSize(viewport);await page.evaluate(()=>{audioVisualizer.mode=0;audioVisualizer.updateMode();updateLayout();});
  const cover=await page.locator('#visual-panel').boundingBox(),deck=await page.locator('.deck').boundingBox();expect(Math.abs(cover.y-deck.y)).toBeLessThan(2);expect(Math.abs(cover.width-viewport.width*.90)).toBeLessThan(1);
  expect(await page.locator('#visual-panel').evaluate(e=>getComputedStyle(e).borderTopWidth)).toBe('0px');expect(await page.locator('#cover').evaluate(e=>getComputedStyle(e).borderTopWidth)).toBe('0px');
  await page.evaluate(()=>audioVisualizer.next());const meter=await page.locator('#visual-panel').boundingBox();expect(meter).toEqual(cover);expect(await page.locator('#visual-panel').evaluate(e=>getComputedStyle(e).borderTopWidth)).toBe('0px');
 }
 await page.evaluate(()=>{audioVisualizer.mode=0;audioVisualizer.updateMode();});await expect(page.locator('#intro')).toHaveCount(0);await page.screenshot({path:'test-results/cover-neon-v34.png'});
});
test('copertina nitida senza filtri, vetro solo negli analizzatori e sei comandi centrati',async({page})=>{
 await page.goto('/');await expect(page.locator('#add')).toHaveCount(0);await expect(page.locator('.transport button')).toHaveCount(6);
 const styles=()=>page.evaluate(()=>['visual-panel','cover','audio-visual'].map(id=>{const s=getComputedStyle(document.getElementById(id));return {background:s.backgroundColor,backdrop:s.backdropFilter||s.webkitBackdropFilter,filter:s.filter};}));
 let values=await styles();for(const s of values){expect(s.background).toBe('rgba(0, 0, 0, 0)');expect(s.backdrop).toBe('none');expect(s.filter).toBe('none');}
 await page.click('#visual-panel');values=await styles();expect(values[0].background).toBe('rgba(10, 18, 32, 0.25)');expect(values[2].backdrop).toBe('blur(8px)');
 for(let i=0;i<6;i++)await page.evaluate(()=>audioVisualizer.next());values=await styles();expect(values[0].backdrop).toBe('none');expect(values[2].background).toBe('rgba(0, 0, 0, 0)');
 for(const viewport of [{width:360,height:740},{width:915,height:412}]){await page.setViewportSize(viewport);const buttons=await page.locator('.transport button').all();const first=await buttons[0].boundingBox(),last=await buttons[5].boundingBox(),bar=await page.locator('.transport').boundingBox();expect(Math.abs((first.x+last.x+last.width)/2-(bar.x+bar.width/2))).toBeLessThan(2);}
});
test('riprende ultimo brano e secondo esatto da memoria Android senza autoplay',async({page})=>{
 await page.addInitScript(()=>{
  if(!localStorage.getItem('test-native-resume'))localStorage.setItem('test-native-resume',JSON.stringify({lastTrackKey:'local:second',lastPosition:4.25,updatedAt:1}));
  window.AndroidMedia={library:()=>JSON.stringify(['first','second'].map(id=>({id:'local:'+id,name:id+'.mp3',title:id,artist:'Artist',duration:10000,coverUrl:'assets/cover.jpg'}))),playlist:()=>JSON.stringify(['local:second']),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},playbackResume:()=>localStorage.getItem('test-native-resume'),savePlaybackResume:json=>localStorage.setItem('test-native-resume',json)};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>{const bytes=stereoWav().buffer,range=r.request().headers().range;const m=range&&range.match(/bytes=(\d+)-(\d*)/);if(m){const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;return r.fulfill({status:206,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length},body:bytes.subarray(start,end+1)});}return r.fulfill({contentType:'audio/wav',headers:{'Accept-Ranges':'bytes'},body:bytes});});
 await page.goto('/');await expect(page.locator('#title')).toHaveText('second');await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeCloseTo(4.25,2);expect(await page.evaluate(()=>audio.paused)).toBe(true);
 await expect(page.locator('#local')).toHaveText('DM Audio Player');await expect(page.locator('#stream')).toHaveText('DM Audio Streaming');
 await page.click('#play');await page.evaluate(()=>audio.currentTime=6.125);await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeGreaterThanOrEqual(6.125);await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(AndroidMedia.playbackResume()).lastPosition)).toBeGreaterThanOrEqual(6.125);const saved=await page.evaluate(()=>JSON.parse(AndroidMedia.playbackResume()));expect(saved.lastTrackKey).toBe('local:second');expect(saved.lastPosition).toBeGreaterThanOrEqual(6.125);
 await page.reload();await expect(page.locator('#title')).toHaveText('second');await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeCloseTo(saved.lastPosition,1);expect(await page.evaluate(()=>audio.paused)).toBe(true);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dm-playback-resume')).lastTrackKey)).toBe('local:second');
});
test('ripresa limita posizione oltre durata e non sovrascrive il nuovo brano con eventi vecchi',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('dm-playback-resume',JSON.stringify({lastTrackKey:'local:b',lastPosition:999,updatedAt:1}));window.AndroidMedia={library:()=>JSON.stringify(['a','b'].map(id=>({id:'local:'+id,name:id+'.mp3',title:id,artist:'Artist',duration:10000,coverUrl:'assets/cover.jpg'}))),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>{const bytes=stereoWav().buffer,range=r.request().headers().range;const m=range&&range.match(/bytes=(\d+)-(\d*)/);if(m){const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;return r.fulfill({status:206,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length},body:bytes.subarray(start,end+1)});}return r.fulfill({contentType:'audio/wav',headers:{'Accept-Ranges':'bytes'},body:bytes});});
 await page.goto('/');await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeCloseTo(9.95,1);
 await page.evaluate(()=>load(0));await expect.poll(()=>page.evaluate(()=>loadedTrackKey)).toBe('local:a');await page.evaluate(()=>audio.dispatchEvent(new Event('pause')));
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dm-playback-resume')).lastTrackKey)).toBe('local:a');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dm-playback-resume')).lastPosition)).toBe(0);
});
test('salva JSON e carica JSON/M3U8 con ordine, riferimenti locali e brani mancanti',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');const one=stereoWav();one.name='Uno.wav';const two=stereoWav();two.name='Due.wav';await page.setInputFiles('#files',[one,two]);await page.click('#playlist-toggle');
 await expect(page.locator('#playlist-save')).toBeHidden();await expect(page.locator('#playlist-load')).toBeVisible();
 await page.click('[data-library-view=tracks]');await page.locator('.track-add').last().click();await page.locator('.track-add').first().click();await page.click('[data-library-view=playlist]');
 const downloadPromise=page.waitForEvent('download');await page.click('#playlist-save');const download=await downloadPromise;expect(download.suggestedFilename()).toBe('DM-Playlist.json');
 const data=JSON.parse(require('node:fs').readFileSync(await download.path(),'utf8'));expect(data.tracks).toHaveLength(2);expect(data.tracks[0]).toMatchObject({name:'Uno.wav',path:'Uno.wav'});expect(data.tracks[0]).toHaveProperty('id');await expect(page.locator('#status')).toHaveText('Playlist salvata');
 data.tracks.reverse();await page.setInputFiles('#playlist-file',{name:'Salvata.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 expect(await page.evaluate(()=>playlistTracks().map(t=>t.file.name))).toEqual(['Due.wav','Uno.wav']);expect(await page.evaluate(()=>tracks[index].file.name)).toBe('Due.wav');
 await page.setInputFiles('#playlist-file',{name:'Lista.m3u8',mimeType:'audio/x-mpegurl',buffer:Buffer.from('\uFEFF#EXTM3U\n#EXTINF:10,Artista - Canzone\nMusica/Uno.wav\nManca.mp3\nDue.wav\nUno.wav\n')});
 expect(await page.evaluate(()=>playlistTracks().map(t=>t.file.name))).toEqual(['Uno.wav','Due.wav']);await expect(page.locator('#status')).toContainText('1 non trovati');
 const saved=await page.evaluate(()=>JSON.stringify(playlistIds));await page.setInputFiles('#playlist-file',{name:'Errore.json',mimeType:'application/json',buffer:Buffer.from('{broken')});expect(await page.evaluate(()=>JSON.stringify(playlistIds))).toBe(saved);
 expect(await page.evaluate(()=>{tracks.push({...tracks[0],id:'duplicate',file:{name:tracks[0].file.name,size:tracks[0].file.size,webkitRelativePath:''}});return loadPlaylistText('#EXTM3U\nUno.wav');})).toBe(false);expect(await page.evaluate(()=>JSON.stringify(playlistIds))).toBe(saved);
});
test('Android usa i selettori nativi per salvare e caricare playlist',async({page})=>{
 await page.addInitScript(()=>{window.savedDocument='';window.importRequested=false;window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'Été.mp3',size:10,title:'Été',artist:'Artista',duration:180000,coverUrl:'assets/cover.jpg'}]),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},exportPlaylist:json=>window.savedDocument=json,importPlaylist:()=>window.importRequested=true};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await page.evaluate(()=>addToPlaylist(tracks[0]));await page.click('#playlist-toggle');await page.click('#playlist-save');expect(JSON.parse(await page.evaluate(()=>savedDocument)).tracks[0].name).toBe('Été.mp3');
 await page.evaluate(()=>dmPlaylistDocumentResult('saved',''));await expect(page.locator('#status')).toHaveText('Playlist salvata');await page.click('#playlist-load');expect(await page.evaluate(()=>importRequested)).toBe(true);
 await page.evaluate(()=>dmPlaylistDocumentResult('loaded',savedDocument));await expect(page.locator('#status')).toContainText('Playlist caricata');
});
test('visualizzatori vetro leggero senza accumulo di opacità nel canvas',async({page})=>{
 await page.goto('/');await page.evaluate(()=>audioVisualizer.next());expect(await page.locator('#visual-panel').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(10, 18, 32, 0.25)');expect(await page.locator('#audio-visual').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(10, 18, 32, 0.25)');
 expect(await page.evaluate(()=>{audioVisualizer.background();audioVisualizer.background();return audioVisualizer.ctx.getImageData(1,1,1,1).data[3];})).toBeGreaterThanOrEqual(55);
 expect(await page.evaluate(()=>audioVisualizer.ctx.getImageData(1,1,1,1).data[3])).toBeLessThanOrEqual(57);
});
test('WebView legacy: cover adattabile, VU, playlist scorrevole e Cartelle senza API recenti',async({page})=>{
 const fs=require('node:fs'),esbuild=require('esbuild');const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.ResizeObserver=undefined;window.AbortController=undefined;AbortSignal.timeout=undefined;
  Element.prototype.replaceChildren=undefined;Promise.prototype.finally=undefined;
  MediaQueryList.prototype.addEventListener=undefined;HTMLImageElement.prototype.decode=undefined;
  HTMLDialogElement.prototype.showModal=undefined;HTMLDialogElement.prototype.close=undefined;
  window.AndroidMedia={library:()=>JSON.stringify(Array.from({length:80},(_,i)=>({id:'local:'+i,name:'Music'+i+'.mp3',title:'Music '+i,artist:'Artist',duration:180000,coverUrl:'assets/cover.jpg'}))),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">').replace('<script defer src="metadata-reader.js"></script>','')});});
 for(const name of ['app.js','audio-visualizer.js']){const result=await esbuild.transform(fs.readFileSync(name,'utf8'),{target:'chrome61'});await page.route('**/'+name,r=>r.fulfill({contentType:'text/javascript',body:result.code}));}
 await page.route('**/style.css',r=>{let css=fs.readFileSync('style.css','utf8');css=css.replace(/([;{])\s*[\w-]+\s*:[^;{}]*\b(?:dvh|aspect-ratio)[^;{}]*(?=;|})/g,'$1').replace(/aspect-ratio\s*:[^;{}]+[;]?/g,'');return r.fulfill({contentType:'text/css',body:css});});
 await page.route('**/local-audio/**',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await expect(page.locator('#cover')).toBeVisible();const visual=await page.locator('#visual-panel').boundingBox();expect(visual.width).toBe(Math.round(390*.90));expect(visual.height).toBe(visual.width);
 await page.click('#visual-panel');await expect(page.locator('#visual-panel')).toHaveAttribute('data-visual','analog');expect((await page.locator('#audio-visual').boundingBox()).height).toBe(visual.height);
 await page.click('#playlist-toggle');await expect(page.locator('#visual-panel')).toBeHidden();await page.click('[data-library-view=tracks]');
 await page.locator('#tracks').evaluate(e=>e.scrollTop=e.scrollHeight);expect(await page.locator('#tracks').evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
 await page.locator('#tracks').evaluate(e=>e.scrollTop=0);await page.locator('.track-add').first().click();await page.click('[data-library-view=playlist]');await page.click('#library-clear');await expect(page.locator('#clear-playlist-dialog')).toBeVisible();await page.click('#clear-playlist-cancel');
 const chooser=page.waitForEvent('filechooser');await page.click('[data-library-view=folder]');const picker=await chooser;expect(picker.isMultiple()).toBe(true);await picker.setFiles([]);
 await expect(page.locator('#library-import')).toHaveCount(0);await expect(page.locator('#library-manual')).toHaveCount(0);
 await page.click('#playlist-toggle');await expect(page.locator('#visual-panel')).toBeVisible();await page.setViewportSize({width:740,height:360});await page.setViewportSize({width:360,height:740});await expect(page.locator('#visual-panel')).toBeVisible();
 expect(errors).toEqual([]);await expect(page.locator('#intro')).toHaveCount(0);await page.screenshot({path:'test-results/note8-legacy-layout.png'});
});
test('copertina portrait centrata e canvas nitido su Note 8 e S24 Ultra',async({page})=>{
 await page.goto('/');
 for(const viewport of [{width:360,height:740},{width:412,height:915},{width:430,height:932}]){
  await page.setViewportSize(viewport);
  await expect.poll(()=>page.locator('#visual-panel').evaluate(e=>Math.round(e.getBoundingClientRect().width))).toBe(Math.round(viewport.width*.90));
  const visual=await page.locator('#visual-panel').boundingBox(),slot=await page.locator('.artwork-slot').boundingBox();
  expect(visual.height).toBe(visual.width);expect(Math.abs(visual.y+visual.height/2-slot.y-slot.height/2)).toBeLessThan(2);
  expect(await page.evaluate(()=>audioVisualizer.canvas.width)).toBe(await page.evaluate(()=>Math.round(document.getElementById('visual-panel').clientWidth*Math.min(devicePixelRatio||1,2))));
  await page.click('#visual-panel');await expect(page.locator('#audio-visual')).toBeVisible();expect((await page.locator('#audio-visual').boundingBox()).height).toBe(visual.height);
 }
});
test('timeout compatibile interrompe le richieste anche senza AbortController',async({page})=>{
 await page.goto('/');
 expect(await page.evaluate(async()=>{
  const original=window.fetch,Controller=window.AbortController;let aborted=false;
  try{
   window.fetch=(url,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{aborted=true;reject(new Error('abort'));}));
   await DMCompat.fetchWithTimeout('/timeout',{},10).catch(()=>{});
   window.AbortController=undefined;window.fetch=()=>new Promise(()=>{});
   const timeout=await DMCompat.fetchWithTimeout('/timeout',{},10).then(()=>false,e=>e.name==='TimeoutError');
   return {aborted,timeout};
  }finally{window.fetch=original;window.AbortController=Controller;}
 })).toEqual({aborted:true,timeout:true});
});
test('intro 3D dissolve sul player e menu icone rimane fermo durante lo scorrimento',async({page})=>{
 await page.addInitScript(()=>{window.AndroidMedia={library:()=>JSON.stringify(Array.from({length:120},(_,i)=>({id:'local:'+i,name:'Music'+i+'.mp3',title:'Music '+i,artist:'Artist',duration:180000,coverUrl:'assets/cover.jpg'}))),scanMusic:()=>window.scanRequested=true,catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await expect(page.locator('#intro .face')).toHaveCount(6);await expect(page.locator('#intro')).toContainText('AUDIO EXPERIENCE');expect(await page.evaluate(()=>scanRequested)).toBe(true);
 await expect(page.locator('body')).toHaveClass(/intro-done/,{timeout:4000});await expect(page.locator('#intro')).toHaveCount(0);
 await page.click('#playlist-toggle');await expect(page.locator('#tracks li')).toHaveCount(0);await page.click('[data-library-view=tracks]');await expect(page.locator('#tracks li')).toHaveCount(120);
 const menu=await page.locator('.library-tabs').boundingBox(),nav=await page.locator('main>nav').boundingBox(),list=await page.locator('#tracks').boundingBox();expect(list.height).toBeGreaterThan(400);
 expect(await page.locator('.library-tabs').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await page.locator('#tracks').evaluate(e=>e.scrollTop=e.scrollHeight);expect(await page.locator('#tracks').evaluate(e=>e.scrollTop)).toBeGreaterThan(0);expect(await page.locator('.library-tabs').boundingBox()).toEqual(menu);expect(await page.locator('main>nav').boundingBox()).toEqual(nav);
 const title=await page.locator('#title').boundingBox(),metadata=await page.locator('.metadata-space').boundingBox();expect(title.y).toBeGreaterThanOrEqual(metadata.y);expect(title.y+title.height).toBeLessThanOrEqual(metadata.y+metadata.height);
 await page.screenshot({path:'test-results/library-portrait-v28.png'});
 await page.setViewportSize({width:915,height:412});
 const bottom=await page.locator('.transport').boundingBox(),panel=await page.locator('#playlist-panel').boundingBox();expect(Math.abs(bottom.y+bottom.height-panel.y-panel.height)).toBeLessThan(12);
 await page.screenshot({path:'test-results/library-landscape-v28.png'});
});
test('copertina nitida sopra al titolo in verticale con 387 brani e visualizzazione salvata',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('dm-visual-mode','spatial');
  window.AndroidMedia={library:()=>JSON.stringify(Array.from({length:387},(_,i)=>({id:'local:'+i,name:'Brano'+i+'.mp3',title:i?'Brano '+i:'Heart Of Glass',artist:'Artista',duration:180000,durationUnit:'ms',coverUrl:'assets/cover.jpg'}))),
   catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');
 for(const viewport of [{width:360,height:740},{width:412,height:915},{width:768,height:1024},{width:1024,height:1366}]){
  await page.setViewportSize(viewport);
  await expect(page.locator('#visual-panel')).toHaveAttribute('data-visual','cover');
  await expect(page.locator('#cover')).toBeInViewport({ratio:.98});
  const image=await page.locator('#cover').boundingBox(),title=await page.locator('#title').boundingBox();
  expect(image.height).toBeGreaterThan(150);expect(image.width).toBeGreaterThan(150);expect(image.y+image.height).toBeLessThan(title.y);
  expect(await page.locator('#cover').evaluate(e=>getComputedStyle(e).filter)).toBe('none');
  expect(await page.locator('#cover').evaluate(e=>getComputedStyle(e).opacity)).toBe('1');
 }
 await page.setViewportSize({width:915,height:412});await page.evaluate(()=>{audioVisualizer.mode=4;audioVisualizer.updateMode();});
 await page.setViewportSize({width:412,height:915});await expect(page.locator('#visual-panel')).toHaveAttribute('data-visual','cover');
 expect(await page.evaluate(()=>tracks.length)).toBe(387);
 await page.screenshot({path:'test-results/portrait-cover-visible.png'});
});
test('Android mantiene Streaming selezionabile senza avviare connessioni',async({page})=>{
 await page.addInitScript(()=>{window.AndroidMedia={library:()=> '[]',catalog:()=>{}};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 const calls=[];page.on('request',r=>{if(r.url().includes('/recaster/'))calls.push(r.url());});
 await page.goto('/');await expect(page.locator('#stream')).toBeVisible();
 await page.evaluate(()=>setMode('stream'));expect(await page.evaluate(()=>mode)).toBe('stream');expect(calls).toEqual([]);
});
test('Svuota playlist chiede conferma e conserva tutta la libreria',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());await page.click('#playlist-toggle');
 await expect(page.locator('#tracks li')).toHaveCount(0);await expect(page.locator('#library-clear')).toBeHidden();
 await page.click('[data-library-view=tracks]');await page.click('.track-add');await expect(page.locator('.track-add')).toBeDisabled();
 await page.click('[data-library-view=playlist]');await expect(page.locator('#tracks li')).toHaveCount(1);
 await page.click('#play');await page.click('#library-clear');await page.click('#clear-playlist-cancel');expect(await page.evaluate(()=>playlistIds.length)).toBe(1);
 await page.click('#library-clear');await page.click('#clear-playlist-confirm');
 expect(await page.evaluate(()=>({library:tracks.length,playlist:playlistIds.length,paused:audio.paused,index}))).toEqual({library:1,playlist:0,paused:true,index:-1});
 await expect(page.locator('#title')).toHaveText('Nessun brano');await expect(page.locator('#library-clear')).toBeHidden();
 await page.click('[data-library-view=tracks]');await expect(page.locator('#tracks li')).toHaveCount(1);
});
test('metadati tardivi aggiornano la libreria senza riempire la playlist svuotata',async({page})=>{
 await page.goto('/');await page.evaluate(()=>{window.DMMetadata={...DMMetadata,readLocalFile:()=>new Promise(resolve=>window.completeOldRead=resolve)};});
 await page.setInputFiles('#files',stereoWav());await page.click('#playlist-toggle');
 await expect.poll(()=>page.evaluate(()=>typeof window.completeOldRead)).toBe('function');
 await page.click('[data-library-view=tracks]');await page.click('.track-add');await page.click('[data-library-view=playlist]');
 await page.click('#library-clear');await page.click('#clear-playlist-confirm');
 await page.evaluate(()=>window.completeOldRead({title:'Metadati aggiornati',artist:'Autore',duration:100}));
 expect(await page.evaluate(()=>tracks.length)).toBe(1);expect(await page.evaluate(()=>playlistIds.length)).toBe(0);await expect(page.locator('#title')).toHaveText('Nessun brano');
});
test('durate Android convertite in secondi e salvataggio senza moltiplicazioni ripetute',async({page})=>{
 await page.addInitScript(()=>{
  window.durationCatalog=[];
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'Brano.mp3',title:'Brano',artist:'Test',duration:222000,durationUnit:'ms',authorized:false,accessError:'Permesso file scaduto'}]),
   catalog:value=>window.durationCatalog=JSON.parse(value),metadata:()=>{},playback:()=>{},artwork:()=>{}};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.goto('/');
 expect(await page.evaluate(()=>tracks[0].duration)).toBe(222);
 expect(await page.evaluate(()=>[fmtTime(222000),fmtTime(222000000),fmtTime(301322000000),fmtTime(222),fmtTime(NaN)])).toEqual(['3:42','3:42','5:01','3:42','0:00']);
 await expect.poll(()=>page.evaluate(()=>window.durationCatalog[0]?.duration)).toBe(222000);
 await page.evaluate(()=>{render();render();});
 await expect.poll(()=>page.evaluate(()=>window.durationCatalog[0]?.duration)).toBe(222000);
});
test('riautorizzazione sostituisce un brano esistente senza duplicati',async({page})=>{
 const wav=stereoWav();wav.name='Riautorizza.wav';
 await page.addInitScript(({name,size})=>{
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:old',name,size,title:'Titolo salvato',artist:'Autore salvato',metadataEnriched:true,authorized:false,accessError:'Permesso file scaduto: premi Aggiungi brani per riautorizzare la cartella/file'}]),
   trackId:()=> 'local:new',catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},folderFor:()=>''};
 },{name:wav.name,size:wav.buffer.length});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-audio/**',r=>r.fulfill({contentType:'audio/wav',body:wav.buffer}));
 await page.route('**/local-cover/**',r=>r.fulfill({contentType:'image/jpeg',path:'assets/cover.jpg'}));
 await page.goto('/');await page.click('#play');await expect(page.locator('#status')).toContainText('ripetere la scansione');
 await page.setInputFiles('#files',wav);
 expect(await page.evaluate(()=>tracks.length)).toBe(1);
 expect(await page.evaluate(()=>({id:tracks[0].id,authorized:tracks[0].authorized,title:tracks[0].title}))).toEqual({id:'local:new',authorized:true,title:'Titolo salvato'});
 await expect(page.locator('#audio')).toHaveAttribute('src',/local-audio\/local%3Anew/);
 await page.click('#play');await expect.poll(()=>page.evaluate(()=>audio.currentTime)).toBeGreaterThan(0);
});
test('query cover rimuove solo suffissi promozionali e conserva il titolo visualizzato',async({page})=>{
 const titles=[];await page.route('**/api/cover?*',r=>{titles.push(new URL(r.request().url()).searchParams.get('title'));return r.fulfill({json:{found:false}});});
 await page.goto('/');await page.setInputFiles('#files',file({title:'Song (Official Video) (Lyrics)',cover:false}));
 await expect.poll(()=>titles.includes('Song')).toBe(true);
 await expect(page.locator('#title')).toHaveText('Song (Official Video) (Lyrics)');
 expect(await page.evaluate(()=>[searchTitle('Song (Audio)'),searchTitle('Song (Official Audio)'),searchTitle('Song (Visualizer)'),searchTitle('Song (Live)')])).toEqual(['Song','Song','Song','Song (Live)']);
});
test('errore audio mostra codice tecnico e messaggio senza essere sovrascritto da play',async({page})=>{
 await page.goto('/');await page.setInputFiles('#files',stereoWav());
 await page.evaluate(()=>{
  Object.defineProperty(audio,'error',{configurable:true,value:{code:4,message:'MEDIA_ERR_SRC_NOT_SUPPORTED: access denied'}});
  Object.defineProperty(audio,'play',{configurable:true,value:()=>Promise.reject(new DOMException('Unsupported source','NotSupportedError'))});
  audio.onerror();
 });
 await expect(page.locator('#status')).toContainText('codice 4');
 await expect(page.locator('#status')).toContainText('access denied');
 await page.click('#play');await expect(page.locator('#status')).toContainText('MEDIA_ERR_SRC_NOT_SUPPORTED');
 await page.evaluate(()=>{Object.defineProperty(audio,'error',{configurable:true,value:{code:3,message:'Decoder failed'}});audio.onerror();});
 await expect(page.locator('#status')).toContainText('codice 3');await expect(page.locator('#status')).toContainText('Decoder failed');
 expect(await page.locator('#status').getAttribute('title')).toContain('Decoder failed');
});
test('cleanTitle web rispetta prefissi ed eccezioni della suite condivisa Android',async({page})=>{
 const cases=require('./test-fixtures/title-cleaning.json');
 await page.goto('/');
 const actual=await page.evaluate(cases=>cases.map(([raw])=>[cleanTitle(raw),cleanTitle(cleanTitle(raw))]),cases);
 expect(actual).toEqual(cases.map(([,expected])=>[expected,expected]));
 expect(await page.evaluate(()=>filenameInfo('01 - Artista - 10. Titolo.mp3'))).toEqual({artist:'Artista',title:'Titolo'});
 expect(await page.evaluate(()=>filenameInfo('7 Years.mp3'))).toEqual({artist:'',title:'7 Years'});
});
test('prefissi nei tag ID3 vengono rimossi prima della UI e della ricerca cover',async({page})=>{
 const searches=[];await page.route('**/api/cover?*',r=>{searches.push(new URL(r.request().url()).searchParams.get('title'));return r.fulfill({json:{found:false}});});
 await page.goto('/');await page.setInputFiles('#files',file({title:'1-02 Titolo ID3',cover:false}));
 await expect(page.locator('#title')).toHaveText('Titolo ID3');
 await expect.poll(()=>searches.includes('Titolo ID3')).toBe(true);
 expect(searches.some(value=>value.includes('1-02'))).toBe(false);
 await page.setInputFiles('#files',file({title:'7 Years'}));await page.evaluate(()=>load(1));
 await expect(page.locator('#title')).toHaveText('7 Years');
});
test('titoli della libreria Android vengono puliti e ripubblicati',async({page})=>{
 await page.addInitScript(()=>{
  window.cleanCatalog=[];window.lookupTitles=[];
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'Brano.mp3',title:'01_Titolo salvato',artist:'Artista'}]),
   catalog:value=>window.cleanCatalog=JSON.parse(value),metadata:()=>{},playback:()=>{},artwork:()=>{},
   lookupOnlineMetadata:(title,artist,id)=>{window.lookupTitles.push(title);setTimeout(()=>window.dmOnlineMetadataResult(id,{found:false}),0);}};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-cover/**',r=>r.fulfill({status:404,body:''}));
 await page.goto('/');await expect(page.locator('#title')).toHaveText('Titolo salvato');
 await expect.poll(()=>page.evaluate(()=>window.cleanCatalog[0]?.title)).toBe('Titolo salvato');
 expect(await page.evaluate(()=>window.lookupTitles)).toEqual(['Titolo salvato']);
});
test('copertina album salvata viene aggiornata una volta al singolo',async({page})=>{
 const image='data:image/jpeg;base64,'+require('fs').readFileSync('assets/cover.jpg').toString('base64');
 await page.addInitScript(image=>{
  window.singleLookups=0;
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'Song.mp3',title:'Song',artist:'Artist',album:'Old Album',duration:180000,metadataEnriched:true,artworkFile:'recognized-old.jpg'}]),
   catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},lookupOnlineMetadata:(title,artist,id)=>{
    window.singleLookups++;setTimeout(()=>window.dmOnlineMetadataResult(id,{found:true,artist:'Artist',album:'Song - Single',coverDataUrl:image,coverKind:'single',coverSearchVersion:2,source:'iTunes Search · JP'}),20);
   }};
 },image);
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-cover/**',r=>r.fulfill({contentType:'image/jpeg',path:'assets/cover.jpg'}));
 await page.goto('/');
 await expect.poll(()=>page.evaluate(()=>tracks[0].coverSearchVersion)).toBe(2);
 expect(await page.evaluate(()=>tracks[0].album)).toBe('Song - Single');
 await page.evaluate(()=>present(tracks[0]));
 await expect(page.locator('#cover-credit')).toHaveText('Copertina del singolo');
 expect(await page.evaluate(()=>window.singleLookups)).toBe(1);
});
test('interfaccia senza AudD e migrazione elimina il vecchio token',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('dm-audd-token','obsolete-test-token'));
 await page.goto('/');
 await expect(page.locator('#recognize,#settings,#audd-settings')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('dm-audd-token'))).toBeNull();
});
test('Android usa il bridge nativo e visualizza copertina incorporata e artista',async({page})=>{
 const image='data:image/jpeg;base64,'+require('fs').readFileSync('assets/cover.jpg').toString('base64');
 await page.addInitScript(image=>{window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'10 Okydoky.mp3',artist:''}]),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{},lookupOnlineMetadata:(title,artist,id)=>{
  window.nativeLookupTitle=title;setTimeout(()=>window.dmOnlineMetadataResult(id,{found:true,artist:'Artista nativo',album:'Album nativo',coverDataUrl:image,source:'iTunes Search'}),10);
 }};},image);
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-cover/**',r=>r.fulfill({status:404,body:''}));
 let remoteFetches=0;page.on('request',request=>{if(/musicbrainz|coverartarchive|itunes\.apple/.test(request.url()))remoteFetches++;});
 await page.goto('/');
 await expect(page.locator('#artist')).toHaveText('Artista nativo');
 await expect(page.locator('#cover')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
 expect(await page.evaluate(()=>window.nativeLookupTitle)).toBe('Okydoky');
 expect(await page.evaluate(()=>tracks[0].album)).toBe('Album nativo');
 expect(remoteFetches).toBe(0);
});
test('Android senza copertina incorporata cerca titolo numerico e completa artista',async({page})=>{
 await page.addInitScript(()=>{window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'16 Historias De Amor.mp3',title:'Historias De Amor',artist:'',duration:120000}]),catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};});
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/local-cover/**',r=>r.fulfill({status:404,body:''}));
 let searches=0;
 await page.route('https://musicbrainz.org/ws/2/recording/**',r=>{searches++;return r.fulfill({json:{recordings:searches===1?[]:[{title:'Historias De Amor','artist-credit':[{name:'Artista verificato'}],releases:[{id:'12345678-1234-1234-1234-123456789abc'}]}]}});});
 await page.route('https://coverartarchive.org/release/**',r=>r.fulfill({status:404,body:''}));
 await page.goto('/');
 await expect(page.locator('#artist')).toHaveText('Artista verificato');
 expect(await page.evaluate(()=>filenameInfo('16 Historias De Amor.mp3'))).toEqual({title:'Historias De Amor',artist:''});
 expect(await page.evaluate(()=>tracks[0].coverUrl)).toBe('');
 await expect(page.locator('#cover-credit')).toHaveText('Nessuna copertina trovata');
 expect(searches).toBe(2);
});
test('fallback copertine web accetta redirect HTTPS e pulisce i numeri traccia',async({page})=>{
 await page.addInitScript(()=>{const original=window.fetch;window.fetch=async(...args)=>{const response=await original(...args);if(String(args[0]).startsWith('https://coverartarchive.org/'))Object.defineProperty(response,'url',{value:'https://archive.org/test-cover.jpg'});return response;};});
 const id='12345678-1234-1234-1234-123456789abc';
 await page.route('**/api/cover?*',r=>r.fulfill({status:503,body:''}));
 await page.route('https://musicbrainz.org/ws/2/recording/**',r=>r.fulfill({json:{recordings:[{title:'Titolo','artist-credit':[{name:'Artista'}],releases:[{id,title:'Album'}]}]}}));
 await page.route('https://coverartarchive.org/release/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'image/jpeg',body:Buffer.from('cover')}));
 await page.route('https://archive.org/test-cover.jpg',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'image/jpeg',body:Buffer.from('cover')}));
 await page.goto('/');
 expect(await page.evaluate(()=>filenameInfo('01 - Artista - Titolo.mp3'))).toEqual({artist:'Artista',title:'Titolo'});
 expect(await page.evaluate(()=>filenameInfo('Artista - Titolo.mp3'))).toEqual({artist:'Artista',title:'Titolo'});
 expect(await page.evaluate(()=>filenameInfo('01 Artista - Titolo.mp3'))).toEqual({artist:'Artista',title:'Titolo'});
 expect(await page.evaluate(()=>filenameInfo('10 Okydoky.mp3'))).toEqual({artist:'',title:'Okydoky'});
 const cover=await page.evaluate(async()=>{const track={title:'Titolo',artist:'Artista'};presentation=track;await onlineCover(track,coverEpoch);return track.thumbnailUrl || document.getElementById('cover-credit').textContent;});
 expect(cover).toBe('https://archive.org/test-cover.jpg');
});
test('Android ripristina fallback e conserva metadati; Wake Lock viene riacquisito',async({page})=>{
 await page.route('https://archive.org/saved.jpg',r=>r.fulfill({contentType:'image/jpeg',path:'assets/cover.jpg'}));
 await page.addInitScript(()=>{
  window.wakeRequests=0;window.nativeWake=0;
  Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.wakeRequests++;const lock=new EventTarget();lock.released=false;window.testWake=lock;return lock;}}});
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'01 - Artista - Titolo.mp3',title:'',artist:'',author:'Autore',album:'Album',duration:120000,coverUrl:'https://archive.org/saved.jpg'}]),
   keepScreenOn:()=>window.nativeWake++,catalog:()=>{},metadata:()=>{},playback:()=>{},artwork:()=>{}};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.goto('/');
 const track=await page.evaluate(()=>({title:tracks[0].title,artist:tracks[0].artist,author:tracks[0].author,album:tracks[0].album,duration:tracks[0].duration,coverUrl:tracks[0].coverUrl}));
 expect(track).toEqual({title:'Titolo',artist:'Artista',author:'Autore',album:'Album',duration:120,coverUrl:'https://archive.org/saved.jpg'});
 expect(await page.evaluate(()=>window.nativeWake)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>window.wakeRequests)).toBe(1);
 await page.evaluate(()=>{window.testWake.dispatchEvent(new Event('release'));document.dispatchEvent(new Event('visibilitychange'));});
 await expect.poll(()=>page.evaluate(()=>window.wakeRequests)).toBe(2);
});
test('importazione locale ignora M3U e M3U8 senza messaggi di brani mancanti',async({page})=>{
 await page.goto('/');
 const first={name:'Musica.m3u',mimeType:'audio/x-mpegurl',buffer:Buffer.from('#EXTM3U\nCartella/Brano.wav\n')};
 const second={name:'Musica.m3u8',mimeType:'audio/mpegurl',buffer:Buffer.from('#EXTM3U\nAltro.mp3\n')};
 await page.setInputFiles('#files',[first,second]);
 expect(await page.evaluate(()=>tracks.length)).toBe(0);
 await expect(page.locator('#status')).not.toContainText('M3U');
 const wav=stereoWav();wav.name='Brano.wav';await page.setInputFiles('#files',[first,wav,second]);
 expect(await page.evaluate(()=>tracks.map(track=>track.file.name))).toEqual(['Brano.wav']);
 await expect(page.locator('#status')).not.toContainText('M3U');
});
test('riproduzione musicale recupera il contesto audio interrotto',async({page})=>{
 await page.addInitScript(()=>{const Native=window.AudioContext;window.AudioContext=new Proxy(Native,{construct(target,args){window.audioOptions=args[0];return Reflect.construct(target,args);}});});
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());await page.click('#play');
 expect(await page.evaluate(()=>window.audioOptions.latencyHint)).toBe('playback');
 await page.evaluate(()=>audioVisualizer.context.suspend());
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.context.state)).toBe('running');
 await expect.poll(()=>page.evaluate(()=>Math.max(...audioVisualizer.samples[0]))).toBeGreaterThan(.45);
 await page.click('#play');
 await page.evaluate(()=>audioVisualizer.context.suspend());
 expect(await page.evaluate(()=>audioVisualizer.context.state)).toBe('suspended');
});
test('titolo e autore non spostano copertina barra e comandi',async({page})=>{
 await page.goto('/');
 for(const viewport of [{width:390,height:844},{width:915,height:412}]){
  await page.setViewportSize(viewport);
  await page.evaluate(()=>{scrolling('title','');scrolling('artist','');scrolling('credits','');document.getElementById('cover-credit').textContent='';status('');});
  const before=await Promise.all(['.artwork-slot','.timeline','.transport'].map(s=>page.locator(s).boundingBox()));
  await page.setInputFiles('#files',file({title:'Un titolo molto lungo da mantenere fermo nella sua riga senza spostare i comandi'}));
  await page.evaluate(()=>load(tracks.length-1));
  await expect(page.locator('#artist')).toHaveText('Artista di prova');
  await page.evaluate(()=>status('Metadati caricati'));
  const after=await Promise.all(['.artwork-slot','.timeline','.transport'].map(s=>page.locator(s).boundingBox()));
  before.forEach((rect,i)=>{expect(Math.abs(rect.y-after[i].y)).toBeLessThan(1);expect(Math.abs(rect.height-after[i].height)).toBeLessThan(1);});
 }
});
test('copertina trasparente pulsa con i bassi e torna ferma in pausa',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav(1,80));await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.coverPulse)).toBeGreaterThan(.1);
 await expect(page.locator('#audio-visual')).toBeVisible();
 expect(await page.locator('#visual-panel').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
 await page.locator('#visual-panel').screenshot({path:'test-results/copertina-spettro.png'});
 await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.coverPulse)).toBe(0);
 expect(await page.locator('#cover').evaluate(e=>e.style.transform)).toBe('scale(1)');
});
test('audio conserva il livello originale senza normalizzazione',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>Math.max(...audioVisualizer.samples[0]))).toBeGreaterThan(.45);
 expect(await page.evaluate(()=>audioVisualizer.normalGain)).toBeUndefined();
 expect(await page.evaluate(()=>audioVisualizer.compressor)).toBeUndefined();
 expect(await page.evaluate(()=>audioVisualizer.limiter)).toBeUndefined();
 await page.setInputFiles('#files',stereoWav(.08));await page.evaluate(()=>load(1,true));
 await expect.poll(()=>page.evaluate(()=>Math.max(...audioVisualizer.samples[0]))).toBeLessThan(.05);
 await expect.poll(()=>page.evaluate(()=>Math.max(...audioVisualizer.samples[0]))).toBeGreaterThan(.03);
});
test('il player termina al bordo inferiore senza fascia vuota sotto',async({page})=>{
 await page.goto('/');
 for(const viewport of [{width:390,height:844},{width:915,height:412},{width:820,height:1180}]){
  await page.setViewportSize(viewport);
  const player=await page.locator('.player').boundingBox();
  expect(Math.abs(viewport.height-(player.y+player.height))).toBeLessThanOrEqual(3);
  await expect(page.locator('#play')).toBeInViewport({ratio:1});
 }
});
test('sfondo segue la copertina e resta visibile dietro al lettore',async({page})=>{
 await page.goto('/');await page.setInputFiles('#files',file({title:'Copertina sfondo'}));
 await expect(page.locator('#cover')).toHaveAttribute('src',/^blob:/);
 await expect.poll(()=>page.evaluate(()=>document.getElementById('app-backdrop').src===document.getElementById('cover').src)).toBe(true);
 await expect.poll(()=>page.locator('#app-backdrop').evaluate(e=>+getComputedStyle(e).opacity)).toBeGreaterThan(.3);
 expect(await page.locator('#app-backdrop').evaluate(e=>getComputedStyle(e).transitionDuration)).toBe('1.2s');
 await expect.poll(()=>page.locator('#app-backdrop-previous').evaluate(e=>+getComputedStyle(e).opacity)).toBeLessThan(.15);
 await page.screenshot({path:'test-results/sfondo-copertina.png'});
});
test('Android ripristina la libreria e risponde ai tasti delle categorie',async({page})=>{
 await page.addInitScript(()=>{
  window.restoredCatalog=[];window.youtubeOpened=false;
  window.AndroidMedia={library:()=>JSON.stringify([{id:'local:test',name:'Brano.mp3',size:1234,title:'Brano salvato',artist:'RobDJ',author:'Compositore',album:'Album salvato',genre:'House',folder:'Musica',duration:120000}]),
    catalog:value=>window.restoredCatalog=JSON.parse(value),metadata:()=>{},artwork:()=>{},playback:()=>{},openYouTube:()=>window.youtubeOpened=true};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.goto('/');await page.click('#playlist-toggle');await expect(page.locator('#tracks li')).toHaveCount(0);await page.click('[data-library-view=tracks]');await page.click('.track-add');
 await expect(page.locator('.track-select')).toContainText('Brano salvato');
 for(const [view,label] of [['album','Album salvato'],['artist','RobDJ'],['genre','House'],['folder','Musica']]){
  await page.click('[data-library-view='+view+']');
  await expect(page.locator('.library-group')).toContainText(label);
  await page.click('.library-group button');await expect(page.locator('.track-select')).toContainText('Brano salvato');
 }
 await page.click('[data-library-view=tracks]');await expect(page.locator('.track-select')).toContainText('Brano salvato');
 await page.click('[data-library-view=playlist]');await expect(page.locator('.track-select')).toContainText('Brano salvato');
 await page.click('.library-tabs a');expect(await page.evaluate(()=>youtubeOpened)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>restoredCatalog.length)).toBe(1);
 await page.reload();await page.click('#playlist-toggle');await expect(page.locator('.track-select')).toContainText('Brano salvato');
});
test('metadati Android: titolo artista autore copertina e stato al sistema',async({page})=>{
 await page.addInitScript(()=>{
  window.mediaCalls={metadata:[],artwork:[],state:[]};
  window.AndroidMedia={metadata:value=>mediaCalls.metadata.push(JSON.parse(value)),
   artwork:(id,data)=>mediaCalls.artwork.push({id,data}),playback:value=>mediaCalls.state.push(JSON.parse(value))};
 });
 await page.route('http://127.0.0.1:8098/',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<html lang="it">','<html lang="it" data-platform="android">')});});
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',file({title:'Metadati autoradio'}));
 await expect.poll(()=>page.evaluate(()=>mediaCalls.metadata.some(m=>m.title==='Metadati autoradio'&&m.author==='Autore della canzone'))).toBe(true);
 await expect.poll(()=>page.evaluate(()=>mediaCalls.artwork.length>0)).toBe(true);
 await page.setInputFiles('#files',stereoWav());await page.evaluate(()=>load(1));await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>mediaCalls.state.some(s=>s.state==='playing'))).toBe(true);
 await page.click('#stop');
 expect(await page.evaluate(()=>mediaCalls.state.at(-1).state)).toBe('stopped');
});
test('rotazione: copertina e playlist affiancate ai comandi in orizzontale',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',file());
 await expect(page.locator('#artist')).toHaveText('Artista di prova');
 for(const viewport of [{width:640,height:360},{width:915,height:412},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  const art=await page.locator('.artwork-slot').boundingBox(),details=await page.locator('.details').boundingBox();
  expect(details.x).toBeGreaterThan(art.x+art.width-1);
  for(const id of ['local','stream','prev','play','stop','next','playback-mode','playlist-toggle'])
   await expect(page.locator('#'+id)).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.click('#playlist-toggle');await expect(page.locator('#playlist-panel')).toBeInViewport({ratio:1});
  await page.click('#playlist-toggle');
 }
 await page.screenshot({path:'test-results/layout-orizzontale.png'});
 await page.setViewportSize({width:390,height:844});
 const art=await page.locator('.artwork-slot').boundingBox(),details=await page.locator('.details').boundingBox();
 expect(details.y).toBeGreaterThanOrEqual(art.y+art.height);
 await expect(page.locator('#play')).toBeInViewport({ratio:1});
});
test('riproduzione continua e casuale, con ritorno al brano precedente',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');
 await page.setInputFiles('#files',[file({title:'Uno'}),file({title:'Due'}),file({title:'Tre'})]);
 await expect.poll(()=>page.evaluate(()=>tracks.every(t=>t.tagStatus!=='pending'))).toBe(true);
 await page.evaluate(()=>{play=async()=>{};Math.random=()=>.99;});
 await page.click('#playback-mode');
 await expect(page.locator('#playback-mode')).toHaveAttribute('aria-label','Riproduzione casuale');
 await page.click('#next');await expect(page.locator('#title')).toHaveText('Tre');
 await page.click('#prev');await expect(page.locator('#title')).toHaveText('Uno');
 await page.click('#playback-mode');
 await page.click('#next');await expect(page.locator('#title')).toHaveText('Due');
 await page.evaluate(()=>{load(2);audio.onended();});
 await expect(page.locator('#title')).toHaveText('Uno');
});
test('comandi visibili su Android piccolo e tablet in orizzontale',async({page})=>{
 await page.goto('/');
 for(const viewport of [{width:360,height:640},{width:640,height:360},{width:1024,height:600}]){
  await page.setViewportSize(viewport);
  for(const id of ['local','stream','prev','play','stop','next','playlist-toggle']){
   await expect(page.locator('#'+id)).toBeInViewport({ratio:1});
   await expect(page.locator('#'+id+' svg')).toBeVisible();
  }
 }
});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=','base64');
function file({title='Un titolo molto lungo che deve scorrere completamente sullo schermo del telefono',cover=true}={}){
 const frame=(id,data)=>{const size=Buffer.alloc(4);size.writeUInt32BE(data.length);return Buffer.concat([Buffer.from(id),size,Buffer.alloc(2),data]);};
 const text=(id,value)=>frame(id,Buffer.concat([Buffer.from([3]),Buffer.from(value)]));
 const frames=[text('TIT2',title),text('TPE1','Artista di prova'),text('TCOM','Autore della canzone'),text('TALB','Album di prova')];
 if(cover)frames.push(frame('APIC',Buffer.concat([Buffer.from([0]),Buffer.from('image/png\0'),Buffer.from([3,0]),png])));
 const tags=Buffer.concat(frames),n=tags.length;
 const header=Buffer.concat([Buffer.from('ID3'),Buffer.from([3,0,0,(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127])]);
 const audio=Buffer.alloc(417*4);for(let i=0;i<4;i++)audio.set([255,251,144,100],i*417);
 return {name:title.replace(/[^a-z0-9]+/gi,'_')+'.mp3',mimeType:'audio/mpeg',buffer:Buffer.concat([header,tags,audio])};
}
test('tag locali, copertina incorporata e testo scorrevole senza allargare lo schermo',async({page})=>{
 let online=0;await page.route('**/api/cover?*',route=>{online++;return route.fulfill({json:{found:false}});});
 await page.goto('/');await page.setInputFiles('#files',file());
 await expect(page.locator('#artist')).toHaveText('Artista di prova');
 await expect(page.locator('#credits')).toContainText('Autore: Autore della canzone');
 await expect(page.locator('#cover')).toHaveAttribute('src',/^blob:/);
 await expect(page.locator('#title')).toHaveClass(/is-scrolling/);
 await page.evaluate(()=>{libraryView='tracks';render();});await expect(page.locator('#tracks')).toContainText('Artista di prova');
 expect(online).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/metadati-mobile.png',fullPage:true});
 await page.setViewportSize({width:820,height:1180});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/metadati-tablet.png',fullPage:true});
});
test('cover online solo se manca quella incorporata',async({page})=>{
 let queries=[];await page.route('**/api/cover?*',route=>{queries.push(new URL(route.request().url()));return route.fulfill({json:{found:true,url:'https://coverartarchive.org/release/12345678-1234-1234-1234-123456789abc/front-500',source:'Cover Art Archive · MusicBrainz',sourceUrl:'https://musicbrainz.org/'}});});
 await page.route('https://coverartarchive.org/**',r=>r.fulfill({contentType:'image/png',body:png}));
 await page.goto('/');await page.setInputFiles('#files',file({title:'Senza immagine',cover:false}));
 await expect(page.locator('#cover')).toHaveAttribute('src',/^https:\/\/coverartarchive/);
 expect(queries).toHaveLength(1);expect(queries[0].searchParams.get('title')).toBe('Senza immagine');
 expect(queries[0].searchParams.get('artist')).toBe('Artista di prova');
});
test('Recaster aggiorna titolo e autore; una ricerca vecchia non sostituisce la nuova cover',async({page})=>{
 let oldRoute;await page.route('**/api/cover?*',r=>{oldRoute=r;});
 await page.route('**/recaster/metadata',r=>r.fulfill({json:{title:'Diretta di prova',artist:'Artista live',author:'Autore live',artwork:'/cover.jpg?v=1',playlist:[]}}));
 await page.route('**/recaster/cover?*',r=>r.fulfill({contentType:'image/png',body:png}));
 await page.route('**/recaster/audio',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await page.setInputFiles('#files',file({cover:false}));
 await expect.poll(()=>!!oldRoute).toBe(true);await page.click('#stream');
 await expect(page.locator('#title')).toHaveText('Diretta di prova');
 await expect(page.locator('#credits')).toContainText('Autore live');
 await expect(page.locator('#cover')).toHaveAttribute('src','/recaster/cover?v=1');
 await oldRoute.fulfill({json:{found:true,url:'https://coverartarchive.org/release/12345678-1234-1234-1234-123456789abc/front-500'}});
 await expect(page.locator('#cover')).toHaveAttribute('src','/recaster/cover?v=1');
 await expect(page.locator('#add')).toHaveCount(0);
});

function stereoWav(scale=1,frequency=440) {
 const rate=44100,frames=rate*10,buffer=Buffer.alloc(44+frames*4);
 buffer.write('RIFF',0);buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVEfmt ',8);
 buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(2,22);
 buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*4,28);buffer.writeUInt16LE(4,32);
 buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(frames*4,40);
 for(let i=0;i<frames;i++) {buffer.writeInt16LE(Math.round(Math.sin(i/rate*2*Math.PI*frequency)*16383*scale),44+i*4);
  buffer.writeInt16LE(Math.round(Math.sin(i/rate*2*Math.PI*(frequency/2))*6553*scale),46+i*4);}
 return {name:'Stereo - Prova.wav',mimeType:'audio/wav',buffer};
}
test('playlist sostituisce la copertina, mostra i dettagli e rimuove i brani',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());
 await page.click('#playlist-toggle');await page.click('[data-library-view=tracks]');await page.click('.track-add');await page.click('[data-library-view=playlist]');
 await expect(page.locator('#visual-panel')).toBeHidden();
 await expect(page.locator('#playlist-panel')).toBeVisible();
 await expect(page.locator('.track-cover')).toBeVisible();
 await expect(page.locator('.track-select')).toContainText('Prova');
 await expect(page.locator('.track-info')).toContainText('Stereo');
 await expect(page.locator('.track-duration')).toHaveText('0:10');
 await page.click('.track-remove');
 await expect(page.locator('#tracks li')).toHaveCount(0);
 await page.click('#playlist-toggle');
 await expect(page.locator('#visual-panel')).toBeVisible();
 await expect(page.locator('#playlist-panel')).toBeHidden();
});
test('categorie playlist: album e artisti mostrano i brani corretti',async({page})=>{
 await page.goto('/');await page.setInputFiles('#files',file({title:'Canzone di prova'}));
 await expect(page.locator('#artist')).toHaveText('Artista di prova');
 await page.click('#playlist-toggle');
 await expect(page.locator('.library-tabs a')).toHaveAttribute('href','https://www.youtube.com/@DanceMusicRobDJ');
 await expect(page.locator('[data-library-view]')).toHaveCount(6);
 await page.click('[data-library-view=album]');
 await expect(page.locator('.library-group')).toContainText('Album di prova');
 await page.click('.library-group button');
 await expect(page.locator('.track-select')).toContainText('Canzone di prova');
 await page.click('#library-back');
 await page.click('[data-library-view=artist]');
 await expect(page.locator('.library-group')).toContainText('Artista di prova');
 await page.click('[data-library-view=tracks]');await page.click('.track-add');await page.click('[data-library-view=playlist]');
 await expect(page.locator('.track-select')).toContainText('Canzone di prova');
});
test('tocchi e tastiera attraversano le sei visualizzazioni e tornano alla cover',async({page})=>{
 await page.goto('/');
 const panel=page.locator('#visual-panel');
 const modes=['analog','digital','waveform','spatial','led','nexus','cover'];
 for(const mode of modes){await panel.click();await expect(panel).toHaveAttribute('data-visual',mode);}
 await expect(page.locator('#audio-visual')).toBeVisible();
 await panel.focus();await page.keyboard.press('Enter');
 await expect(panel).toHaveAttribute('data-visual','analog');
 await page.reload();await expect(panel).toHaveAttribute('data-visual','analog');
 await page.keyboard.press('Tab');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.raf)).toBe(0);
});
test('visualizzazioni ricevono audio stereo reale e i meter tornano a zero in pausa',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());
 await page.click('#visual-panel');await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.levels[0])).toBeGreaterThan(.5);
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.levels[0]>audioVisualizer.levels[1])).toBe(true);
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.samples[0].some(v=>Math.abs(v)>.1))).toBe(true);
 await page.locator('#visual-panel').screenshot({path:'test-results/visual-analogico.png'});
 for(const mode of ['digital','waveform','spatial','led','nexus']){
  await page.click('#visual-panel');await expect(page.locator('#visual-panel')).toHaveAttribute('data-visual',mode);
  await page.locator('#visual-panel').screenshot({path:'test-results/visual-'+mode+'.png'});
 }
 await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.levels)).toEqual([0,0]);
 expect(await page.evaluate(()=>audioVisualizer.samples.every(a=>a.every(v=>v===0)))).toBe(true);
 expect(await page.evaluate(()=>audioVisualizer.raf)).toBe(0);
 await page.evaluate(()=>window.testAudioContext=audioVisualizer.context);
 await page.route('**/recaster/metadata',r=>r.fulfill({json:{title:'Diretta stereo',artist:'DM Recaster Pro'}}));
 await page.route('**/recaster/audio',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.click('#stream');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.levels[0])).toBeGreaterThan(.5);
 expect(await page.evaluate(()=>audioVisualizer.context===window.testAudioContext)).toBe(true);
 await page.click('#stop');
 await expect.poll(()=>page.evaluate(()=>audioVisualizer.levels)).toEqual([0,0]);
 expect(errors).toEqual([]);
});

test('Play avvia l’audio anche se la preparazione del visualizzatore è in attesa',async({page})=>{
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.goto('/');await page.setInputFiles('#files',stereoWav());
 await page.evaluate(()=>{audioVisualizer.prepare=()=>new Promise(()=>{});});
 await page.click('#play');
 await expect.poll(()=>page.evaluate(()=>!document.getElementById('audio').paused&&document.getElementById('audio').currentTime>0)).toBe(true);
 await expect(page.locator('#status')).toHaveText('');
});
test('Streaming si collega e suona al primo tocco senza attendere i metadati',async({page})=>{
 let metadataRoute;
 await page.route('**/recaster/metadata',r=>{metadataRoute=r;});
 await page.route('**/recaster/audio',r=>r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await page.click('#stream');
 await expect.poll(()=>page.evaluate(()=>document.getElementById('audio').currentTime>0)).toBe(true);
 await expect(page.locator('#status')).toHaveText('In ascolto · DM Recaster Pro');
 await expect.poll(()=>!!metadataRoute).toBe(true);
 await metadataRoute.fulfill({json:{title:'Diretta',artist:'Recaster'}});
 await expect(page.locator('#title')).toHaveText('Diretta');
 await page.click('#stop');
 expect(await page.evaluate(()=>streamWanted)).toBe(false);
 expect(await page.evaluate(()=>document.getElementById('audio').paused)).toBe(true);
});
test('Streaming riprova dopo un errore e rispetta la pausa manuale',async({page})=>{
 let attempts=0;
 await page.route('**/recaster/metadata',r=>r.fulfill({json:{title:'Diretta',artist:'Recaster'}}));
 await page.route('**/api/cover?*',r=>r.fulfill({json:{found:false}}));
 await page.route('**/recaster/audio',r=>++attempts===1?r.fulfill({status:503,body:'offline'}):r.fulfill({contentType:'audio/wav',body:stereoWav().buffer}));
 await page.goto('/');await page.click('#stream');
 await expect.poll(()=>page.evaluate(()=>document.getElementById('audio').currentTime>0),{timeout:10000}).toBe(true);
 expect(attempts).toBe(2);
 await page.click('#play');
 expect(await page.evaluate(()=>streamWanted)).toBe(false);
 await expect(page.locator('#status')).toHaveText('In pausa');
 await page.click('#local');
 expect(await page.evaluate(()=>document.getElementById('audio').hasAttribute('src'))).toBe(false);
});


