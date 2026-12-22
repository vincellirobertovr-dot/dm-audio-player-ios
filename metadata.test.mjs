import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readLocalFile} from './metadata-reader.mjs';
import online from './online-cover.cjs';

const id = '12345678-1234-1234-1234-123456789abc';
const record = (artist = 'Artista', title = 'Una canzone') => ({title,
  'artist-credit': [{name: artist}], releases: [{id, title: 'Un album'}]});

test('copertine: titolo e artista devono corrispondere; titoli ambigui non producono immagini', () => {
  assert.equal(online.matchingReleases([record()], {title: 'Una canzone', artist: 'Altro'}).length, 0);
  assert.equal(online.matchingReleases([record()], {title: 'Una canzone', artist: 'Artista'}).length, 1);
  assert.equal(online.matchingReleases([record(), record('Altro')], {title: 'Una canzone'}).length, 0);
  assert.equal(online.matchingReleases([record()], {title: 'Una canzone'}).length, 1);
});

test('copertine: deduplica ricerche, usa cover frontale e conserva il risultato', async () => {
  const calls = [];
  const {lookup} = online.createCoverLookup({interval: 0, fetcher: async url => {
    calls.push(String(url));
    return new Response(JSON.stringify(String(url).includes('musicbrainz.org') ?
      {recordings: [record()]} : {images: [{front: true}]}));
  }});
  const input = {title: 'Una canzone', artist: 'Artista'};
  const [a, b] = await Promise.all([lookup(input), lookup(input)]);
  assert.deepEqual(a, b); assert.equal(a.found, true);
  assert.equal(a.url, `https://coverartarchive.org/release/${id}/front-500`);
  await lookup(input); assert.equal(calls.length, 2);
});

test('copertine: nessun risultato e rete non disponibile non inventano immagini', async () => {
  const empty = online.createCoverLookup({interval: 0, fetcher: async () => new Response('{"recordings":[]}')});
  assert.deepEqual(await empty.lookup({title: 'Sconosciuto'}), {found: false});
  let attempts = 0;
  const retry = online.createCoverLookup({interval: 0, fetcher: async () => {
    if (++attempts === 1) throw Error('offline');
    return new Response('{"recordings":[]}');
  }});
  await assert.rejects(retry.lookup({title: 'Brano'}));
  assert.deepEqual(await retry.lookup({title: 'Brano'}), {found: false});
});

function syncsafe(n) {return Buffer.from([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);}
function frame(id, data) {const size = Buffer.alloc(4);size.writeUInt32BE(data.length);
  return Buffer.concat([Buffer.from(id), size, Buffer.alloc(2), data]);}
function mp3(frames) {
  const tags = Buffer.concat(frames), header = Buffer.concat([Buffer.from('ID3'), Buffer.from([3, 0, 0]), syncsafe(tags.length)]);
  const audio = Buffer.alloc(417 * 4);for (let i = 0; i < 4; i++) audio.set([255, 251, 144, 100], i * 417);
  return new Blob([header, tags, audio], {type: 'audio/mpeg'});
}
const text = (id, value) => frame(id, Buffer.concat([Buffer.from([3]), Buffer.from(value)]));
test('lettura locale: titolo, artista, compositore, album e copertina incorporata', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
  const file = mp3([text('TIT2', 'Canzone di prova'), text('TPE1', 'Artista di prova'),
    text('TCOM', 'Autore di prova'), text('TALB', 'Album di prova'),
    frame('APIC', Buffer.concat([Buffer.from([0]), Buffer.from('image/png\0'), Buffer.from([3, 0]), png]))]);
  const result = await readLocalFile(file);
  assert.equal(result.title, 'Canzone di prova'); assert.equal(result.artist, 'Artista di prova');
  assert.equal(result.author, 'Autore di prova'); assert.equal(result.album, 'Album di prova');
  assert.equal(result.cover.type, 'image/png'); assert.equal(result.cover.size, png.length);
});
test('lettura locale: metadati senza immagine permettono il fallback online', async () => {
  const result = await readLocalFile(mp3([text('TIT2', 'Senza copertina')]));
  assert.equal(result.title, 'Senza copertina'); assert.equal(result.artist, ''); assert.equal(result.cover, null);
});
