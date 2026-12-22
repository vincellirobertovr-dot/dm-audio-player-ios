import {parseBlob, selectCover} from 'music-metadata';

export async function readLocalFile(file) {
  const {common, format} = await parseBlob(file, {duration: true});
  const picture = selectCover(common.picture);
  return {
    title: common.title || '',
    artist: common.artist || common.artists?.join('; ') || common.albumArtist || '',
    author: common.composers?.join('; ') || common.lyricists?.join('; ') || '',
    album: common.album || '',
    genre: common.genres?.join(', ') || '',
    year: common.year ? String(common.year) : '',
    duration: format.duration,
    cover: picture && picture.data.length <= 12 * 1024 * 1024 &&
      /^image\/(jpeg|png|webp|gif)$/i.test(picture.format)
      ? new Blob([picture.data], {type: picture.format}) : null,
  };
}
