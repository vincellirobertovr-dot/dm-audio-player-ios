// MusicBrainz identifies the recording; Cover Art Archive supplies its release artwork.
const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const artistCredit = record => (record['artist-credit'] || [])
  .map(item => (item.name || item.artist?.name || '') + (item.joinphrase || '')).join('');
const uuid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

function matchingReleases(records, input) {
  const candidates = records.filter(record => normalize(record.title) === normalize(input.title) &&
    (!input.artist || normalize(artistCredit(record)) === normalize(input.artist)));
  // A title alone must identify a single artist; never pick an unrelated cover.
  if (!input.artist && new Set(candidates.map(r => normalize(artistCredit(r)))).size !== 1) return [];
  return [...new Map(candidates.flatMap(r => r.releases || [])
    .filter(r => uuid(r.id)).map(r => [r.id, r])).values()]
    .sort((a, b) => Number(normalize(b.title) === normalize(input.album)) -
      Number(normalize(a.title) === normalize(input.album))).slice(0, 3);
}

function createCoverLookup({fetcher = fetch, interval = 1100} = {}) {
  const cache = new Map(), pending = new Map();
  let queue = Promise.resolve(), nextRequest = 0;
  async function json(url) {
    const response = await fetcher(url, {headers: {'User-Agent':
      'DMPlayerAudioStreaming/0.1.0 (private music player)', Accept: 'application/json'},
      signal: AbortSignal.timeout(8000)});
    if (response.status === 404) return null;
    if (!response.ok) throw Error('Catalogo copertine non disponibile');
    const reader = response.body.getReader(), chunks = []; let size = 0;
    try {
      while (true) {const {done, value} = await reader.read(); if (done) break;
        size += value.length; if (size > 1024 * 1024) throw Error('Risposta troppo grande');
        chunks.push(Buffer.from(value));}
    } finally {await reader.cancel().catch(() => {});}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  async function lookup(input) {
    const key = JSON.stringify([normalize(input.title), normalize(input.artist), normalize(input.album)]);
    if (cache.get(key)?.expires > Date.now()) return cache.get(key).value;
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 24) throw Error('Troppe ricerche in corso');
    const job = queue.catch(() => {}).then(async () => {
      const delay = Math.max(0, nextRequest - Date.now());
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      nextRequest = Date.now() + interval;
      const quote = text => '"' + String(text).replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, ' ').trim() + '"';
      const url = new URL('https://musicbrainz.org/ws/2/recording/');
      url.searchParams.set('query', 'recording:' + quote(input.title) +
        (input.artist ? ' AND artist:' + quote(input.artist) : ''));
      url.searchParams.set('fmt', 'json'); url.searchParams.set('limit', '25');
      const result = await json(url); let value = {found: false};
      for (const release of matchingReleases(result?.recordings || [], input)) {
        const art = await json('https://coverartarchive.org/release/' + release.id);
        if (art?.images?.some(image => image.front === true)) {
          value = {found: true, url: 'https://coverartarchive.org/release/' + release.id + '/front-500',
            album: release.title || '', source: 'Cover Art Archive · MusicBrainz',
            sourceUrl: 'https://musicbrainz.org/release/' + release.id}; break;
        }
      }
      cache.delete(key);cache.set(key, {value, expires: Date.now() + (value.found ? 86400000 : 600000)});
      while (cache.size > 256) cache.delete(cache.keys().next().value);
      return value;
    });
    pending.set(key, job);queue = job;
    try {return await job;} finally {pending.delete(key);}
  }
  return {lookup};
}
module.exports = {createCoverLookup, matchingReleases};
