const http=require('node:http'),https=require('node:https'),fs=require('node:fs'),path=require('node:path');
const youtube=require('./youtube-catalog.cjs').createCatalog({cacheFile:path.join(__dirname,'.cache','youtube-catalog.json')});
const covers=require('./online-cover.cjs').createCoverLookup();
const publicNetwork=require('./public-network.cjs');
const source=new URL(process.env.DM_RECASTER_URL||'http://192.168.1.101:7060/');
if(!['http:','https:'].includes(source.protocol))throw Error('Indirizzo Recaster non valido');
const files={'/':'index.html','/webview-compat.js':'webview-compat.js','/youtube-fallback.json':'youtube-fallback.json','/m3u-reader.js':'m3u-reader.js','/online-catalog.js':'online-catalog.js','/player-enhancements.js':'player-enhancements.js','/app.js':'app.js','/recaster-stream.js':'recaster-stream.js','/audio-visualizer.js':'audio-visualizer.js','/metadata-reader.js':'metadata-reader.js','/style.css':'style.css','/manifest.webmanifest':'manifest.webmanifest','/sw.js':'sw.js','/assets/logo.png':'assets/logo.png','/assets/cover.jpg':'assets/cover.jpg'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(req.method!=='GET'){res.writeHead(405).end();return;}
 if(u.pathname==='/api/public'){publicNetwork.proxy(u.searchParams.get('url'),req,res);return;}
 if(u.pathname==='/api/youtube'){(u.searchParams.has('playlist')?youtube.playlist(u.searchParams.get('playlist')):youtube.lookup(u.searchParams.has('refresh'))).then(value=>{if(!res.destroyed)res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(value));});return;}
 if(u.pathname==='/api/cover'){
  const input={};for(const key of ['title','artist','album'])input[key]=(u.searchParams.get(key)||'').trim();
  const send=(code,value)=>{if(!res.destroyed)res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(value));};
  if(!input.title||Object.values(input).some(v=>v.length>500)){send(400,{error:'Titolo non valido'});return;}
  covers.lookup(input).then(value=>send(200,value)).catch(()=>send(503,{error:'Ricerca copertine temporaneamente non disponibile'}));return;
 }
 const routes={'/recaster/audio':'/','/recaster/metadata':'/metadata','/recaster/cover':'/cover.jpg'};
 if(routes[u.pathname]){
  let base;try{base=u.searchParams.has('base')?publicNetwork.localSource(u.searchParams.get('base')):source;}catch{res.writeHead(400).end('Indirizzo Recaster non valido');return;}
  const target=new URL(routes[u.pathname],base);if(u.pathname==='/recaster/cover'&&u.searchParams.has('v'))target.searchParams.set('v',u.searchParams.get('v'));
  const upstream=(target.protocol==='https:'?https:http).get(target,{headers:{'User-Agent':'DM-Nexus-Mobile/0.1'}},r=>{
   if(r.statusCode!==200){r.resume();res.writeHead(502).end('DM Recaster Pro non disponibile');return;}
   res.writeHead(200,{'Content-Type':r.headers['content-type']||'application/octet-stream','Cache-Control':'no-store'});r.pipe(res);r.on('error',()=>res.destroy());
  });
  upstream.setTimeout(15000,()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502).end('DM Recaster Pro non raggiungibile');else res.destroy();});
  res.on('close',()=>upstream.destroy());return;
 }
 const file=files[u.pathname];if(!file){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(path.join(__dirname,file)).pipe(res);
}).listen(Number(process.env.PORT)||8080,'0.0.0.0',()=>console.log('DM Nexus: http://localhost:'+(process.env.PORT||8080)+' — Recaster: '+source.origin));



