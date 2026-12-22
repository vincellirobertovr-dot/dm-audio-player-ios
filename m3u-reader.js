// M3U lists refer to audio files; importing a list does not grant filesystem access.
(function(root) {
  function parse(text) {
    let info = {};
    const entries = [];
    for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (/^#EXTINF:/i.test(line)) {
        const match = line.match(/^#EXTINF:([\d.-]+)[^,]*,(.*)$/i);
        info = match ? {duration: Number(match[1]), label: match[2].trim()} : {};
      } else if (!line.startsWith('#')) {
        // Streaming remains exclusively supplied by DM Recaster Pro.
        if (!/^[a-z][a-z\d+.-]*:/i.test(line) || /^[a-z]:[\\/]/i.test(line))
          entries.push({...info, path: line, name: line.replace(/\\/g, '/').split('/').pop()});
        info = {};
      }
    }
    return entries;
  }
  if (typeof module !== 'undefined') module.exports = {parse};
  else root.DMM3U = {parse};
})(globalThis);
