const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse}=require('./m3u-reader.js');
test('M3U legge BOM, EXTINF, percorsi Windows e nomi Unicode',()=>{
 const entries=parse('\uFEFF#EXTM3U\r\n#EXTINF:123,Artista - Città\r\nC:\\Musica\\Città.mp3\r\nAlbum/Altro.flac\n');
 assert.deepEqual(entries,[{duration:123,label:'Artista - Città',path:'C:\\Musica\\Città.mp3',name:'Città.mp3'},{path:'Album/Altro.flac',name:'Altro.flac'}]);
});
test('M3U ignora commenti e URL esterni al Recaster',()=>{
 assert.deepEqual(parse('#EXTM3U\nhttps://example.com/radio\nfile:///etc/test\n#comment\nBrano.mp3'),[{path:'Brano.mp3',name:'Brano.mp3'}]);
});
