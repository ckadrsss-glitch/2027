// Собирает один автономный index.html. Запуск: node src/build.js
const fs = require('fs'), path = require('path'), d = __dirname, r = f => fs.readFileSync(path.join(d, f)), b64 = (f, m) => `data:${m};base64,${r(f).toString('base64')}`;
const assets = {}; for (const f of fs.readdirSync(path.join(d, 'assets')).filter(f => f.endsWith('.webp'))) assets[f.slice(0, -5)] = b64('assets/' + f, 'image/webp');
const face = (n, f, w, u) => `@font-face{font-family:'${n}';src:url(${b64('assets/' + f, 'font/woff2')}) format('woff2');font-weight:${w};font-display:block;unicode-range:${u}}`, cy = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', la = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215';
const css = face('Yeseva One', 'yeseva-cy.woff2', 400, cy) + face('Yeseva One', 'yeseva-la.woff2', 400, la) + face('Golos Text', 'golos-cy.woff2', '400 900', cy) + face('Golos Text', 'golos-la.woff2', '400 900', la) + r('style.css');
const mkjs = () => `const BUILTIN=${JSON.stringify(Array.from({ length: 8 }, (_, i) => songs[i] || null))};const ASSETS=${JSON.stringify(assets)};const UI_ICONS=${r('assets/ui-icons.json')};const ITEM_SVG=${r('assets/item-icons.json')};\n` + ['data', 'util', 'audio', 'fx', 'stage', 'host', 'ui'].map(f => r(`js/${f}.js`).toString().replace(/^'use strict';\n/, '')).join('\n');
// Песни семьи: src/assets/songs/0.mp3 … 7.mp3 в порядке списка SONGS. Без них приложение тоже соберётся.
const cp = require('child_process'), START = [12.5, 25, 22, 65, 13, 30, 43, 55.5], songs = []; let songTags = '';
for (let i = 0; i < 8; i++) { const f = path.join(d, 'assets/songs', i + '.mp3'); if (!fs.existsSync(f)) continue;
  const raw = cp.execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1e8 }), n = raw.length / 2, st = n / 240, peaks = [];
  for (let k = 0; k < 240; k++) { let m = 0; for (let j = Math.floor(k * st); j < (k + 1) * st && j < n; j++) m = Math.max(m, Math.abs(raw.readInt16LE(j * 2))); peaks.push(+(m / 32768).toFixed(2)); }
  songs[i] = { builtin: true, size: fs.statSync(f).size, dur: n / 8000, peaks, start: START[i] }; songTags += `<script type="text/plain" id="song-${i}">${fs.readFileSync(f).toString('base64')}</script>\n`; }
const map = { songs: songTags, css, js: `'use strict';\n${mkjs().replace(/<\/script/gi, '<\\/script')}`, icon: assets.b1 };
const out = r('template.html').toString().replace(/\{\{(\w+)\}\}/g, (_, k) => map[k]); fs.writeFileSync(path.join(d, '..', 'index.html'), out); console.log('index.html', (out.length / 1048576).toFixed(2), 'МБ');
