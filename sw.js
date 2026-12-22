const CACHE='dm-nexus-v74';const SHELL=['/','/youtube-fallback.json','/webview-compat.js','/style.css','/app.js','/player-enhancements.js','/online-catalog.js','/recaster-stream.js','/audio-visualizer.js','/metadata-reader.js','/assets/logo.png','/assets/cover.jpg','/manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dm-nexus-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||!SHELL.includes(u.pathname))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));});







