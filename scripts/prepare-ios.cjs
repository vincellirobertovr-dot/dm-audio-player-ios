/* Isolated iOS web bundle. Never copies or changes the custom Java Android app. */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www-ios');
const version = require('../package.json').version;
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const files = ['index.html', 'style.css', 'app.js', 'audio-visualizer.js', 'online-catalog.js',
  'player-enhancements.js', 'recaster-stream.js', 'webview-compat.js', 'metadata-reader.js',
  'youtube-fallback.json', 'manifest.webmanifest', 'assets/logo.png', 'assets/cover.jpg'];
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(out, file));
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8')
  .replace('<html lang="it">', '<html lang="it" data-platform="ios">')
  .replace('<audio id="audio"', '<audio playsinline webkit-playsinline id="audio"')
  .replace('<script defer src="webview-compat.js"></script>',
    '<script defer src="webview-compat.js"></script><script defer src="ios-runtime.js"></script>')
  .replace(/(<meta name="app-version" content=")[^"]+("\s*>)/, '$1' + version + '$2');
fs.writeFileSync(path.join(out, 'index.html'), html);
esbuild.buildSync({ entryPoints: [path.join(root, 'ios-runtime.js')], outfile: path.join(out, 'ios-runtime.js'),
  bundle: true, format: 'iife', platform: 'browser', target: 'safari15', charset: 'utf8' });
console.log('Asset iOS preparati in www-ios · ' + version);
