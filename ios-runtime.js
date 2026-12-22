/* Included only in the Capacitor iOS bundle, before app.js. */
import { Capacitor, CapacitorHttp } from '@capacitor/core';

if (Capacitor.getPlatform() === 'ios') {
  document.documentElement.dataset.platform = 'ios';
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  async function request(url, responseType = 'json') {
    const target = new URL(url);
    if (!['https:', 'http:'].includes(target.protocol)) throw Error('Indirizzo di rete non valido');
    const result = await CapacitorHttp.get({ url: target.href, responseType,
      connectTimeout: 15000, readTimeout: 30000 });
    if (result.status < 200 || result.status >= 300) throw Error('HTTP ' + result.status);
    return result.data;
  }
  const json = async url => { const data = await request(url); return typeof data === 'string' ? JSON.parse(data) : data; };
  const text = url => request(url, 'text');
  let database;
  function db() {
    if (!database) database = new Promise((resolve, reject) => {
      const open = indexedDB.open('dm-ios-music', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('tracks', { keyPath: 'key' });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return database;
  }
  async function saveTrack(track) {
    if (!(track.file instanceof Blob)) return;
    const connection = await db();
    const metadata = {};
    for (const key of ['title','artist','author','album','genre','year','duration','metadataEnriched','coverSearchVersion']) metadata[key] = track[key];
    let cover = track.coverUrl || track.thumbnailUrl || '';
    if (cover.startsWith('blob:')) { try { cover = await (await fetch(cover)).blob(); } catch { cover = ''; } }
    await new Promise((resolve, reject) => {
      const tx = connection.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').put({ key: track.file.name + ':' + track.file.size, file: track.file,
        name: track.file.name, type: track.file.type, lastModified: track.file.lastModified, metadata, cover });
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  async function library() {
    const connection = await db();
    const rows = await new Promise((resolve, reject) => {
      const read = connection.transaction('tracks').objectStore('tracks').getAll();
      read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error);
    });
    return rows.map(row => ({ ...row.metadata,
      file: new File([row.file], row.name, { type: row.type, lastModified: row.lastModified }),
      coverUrl: row.cover instanceof Blob ? URL.createObjectURL(row.cover) : row.cover || '',
      authorized: true, tagStatus: 'read' }));
  }
  async function removeTrack(file) {
    const connection = await db();
    return new Promise((resolve, reject) => {
      const tx = connection.transaction('tracks', 'readwrite'); tx.objectStore('tracks').delete(file.name + ':' + file.size);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  async function lookupCover(track) {
    const result = await json('https://itunes.apple.com/search?' + new URLSearchParams({
      term: [track.artist, track.title].filter(Boolean).join(' '), media: 'music', entity: 'song', limit: '10' }));
    const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const candidates = (result.results || []).filter(item => normalize(item.trackName) === normalize(track.title) &&
      (!track.artist || normalize(item.artistName) === normalize(track.artist)) &&
      (track.artist || !track.duration || Math.abs(item.trackTimeMillis / 1000 - track.duration) <= 4));
    candidates.sort((a,b) => Number(/single/i.test(b.collectionName)) - Number(/single/i.test(a.collectionName)));
    const found = candidates[0];
    if (!found?.artworkUrl100) return { found: false };
    const url = found.artworkUrl100.replace(/100x100bb/, '600x600bb');
    const image = await request(url, 'arraybuffer');
    if (typeof image !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(image)) throw Error('Copertina non valida');
    return { found: true, artist: found.artistName, album: found.collectionName, url,
      coverDataUrl: 'data:image/jpeg;base64,' + image,
      source: 'Apple Music / iTunes', sourceUrl: found.trackViewUrl };
  }
  function parseFeed(xml) {
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    if (document.querySelector('parsererror')) throw Error('Feed YouTube non valido');
    return Array.from(document.getElementsByTagName('entry')).map(entry => {
      const id = entry.getElementsByTagNameNS('*', 'videoId')[0]?.textContent || '';
      return { id, title: entry.getElementsByTagName('title')[0]?.textContent || 'Compilation',
        published: entry.getElementsByTagName('published')[0]?.textContent || '', thumbnail: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' };
    }).filter(video => /^[\w-]{11}$/.test(video.id));
  }
  async function youtube(playlistId) {
    const saved = await (await fetch('youtube-fallback.json')).json();
    const feed = await text('https://www.youtube.com/feeds/videos.xml?' + (playlistId ? 'playlist_id=' + encodeURIComponent(playlistId) : 'channel_id=' + saved.channelId));
    return { ...saved, playlists: [], videos: parseFeed(feed) };
  }
  window.DMIOS = { json, text, saveTrack, removeTrack, library, lookupCover, youtube };
}
