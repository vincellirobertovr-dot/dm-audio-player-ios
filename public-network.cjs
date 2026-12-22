const https=require('node:https'),dns=require('node:dns/promises'),net=require('node:net');
function privateAddress(ip){return /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)||ip==='::1'||ip==='::'||/^(?:fc|fd|fe8|fe9|fea|feb)/i.test(ip)||/^::ffff:/i.test(ip);}
function localSource(value){const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Indirizzo non valido');if(url.protocol==='http:'&&!(net.isIP(url.hostname)&&privateAddress(url.hostname)||url.hostname==='localhost'))throw Error('HTTP consentito solo nella rete locale');return url;}
async function proxy(address,request,response,redirects=0){
 try{
  const url=new URL(address);if(url.protocol!=='https:'||url.username||url.password||redirects>5)throw Error();
  const records=await dns.lookup(url.hostname,{all:true});if(!records.length||records.some(r=>privateAddress(r.address)))throw Error();
  if(response.destroyed)return;
  const upstream=https.get(url,{headers:{'User-Agent':'DMPlayer/0.1.70',...(request.headers.range?{Range:request.headers.range}:{})}},incoming=>{
   if(incoming.statusCode>=300&&incoming.statusCode<400){incoming.resume();proxy(new URL(incoming.headers.location,url).href,request,response,redirects+1);return;}
   const headers={'Content-Type':incoming.headers['content-type']||'application/octet-stream','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
   for(const name of ['content-length','content-range','accept-ranges'])if(incoming.headers[name])headers[name]=incoming.headers[name];
   response.writeHead(incoming.statusCode,headers);incoming.pipe(response);incoming.on('error',()=>response.destroy());
  });
  upstream.setTimeout(22000,()=>upstream.destroy());upstream.on('error',()=>{if(!response.headersSent)response.writeHead(502).end('Catalogo non disponibile');else response.destroy();});response.on('close',()=>upstream.destroy());
 }catch{if(!response.destroyed&&!response.headersSent)response.writeHead(502).end('Risorsa pubblica non disponibile');}
}
module.exports={proxy,localSource};
