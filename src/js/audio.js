'use strict';
/* Звуковые эффекты синтезируются из шума: ни мелодий, ни чужих записей */
const Sound = {
  ctx: null, cfg: Object.assign({ mute: false, sfx: 0.8, music: 1 }, lsGet('nys.sound', {})),
  init() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      const x = this.ctx = new C();
      this.master = x.createDynamicsCompressor(); this.master.threshold.value = -6; this.master.connect(x.destination);
      this.sfxG = x.createGain(); this.sfxG.connect(this.master);
      this.musG = x.createGain(); this.an = x.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = .72;
      this.musG.connect(this.master);
      const n = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n; this.apply();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  apply() {
    lsSet('nys.sound', this.cfg); if (!this.ctx) return;
    this.sfxG.gain.value = this.cfg.mute ? 0 : this.cfg.sfx * .9; this.musG.gain.value = this.cfg.mute ? 0 : this.cfg.music;
  },
  b(at, d, type, f, o = {}) {
    const x = this.ctx, t = x.currentTime + at, s = x.createBufferSource(), q = x.createBiquadFilter(), g = x.createGain();
    s.buffer = this.noise; s.loop = true; q.type = type; q.Q.value = o.q ?? 1;
    q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d);
    const a = o.a ?? .002; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g ?? .5, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + d);
    s.connect(q).connect(g).connect(this.sfxG); s.start(t, Math.random()); s.stop(t + d + .02);
  },
  clapBuf() {
    if (this._cl) return this._cl;
    const r = this.ctx.sampleRate, L = 4.6, buf = this.ctx.createBuffer(2, r * L, r);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let k = 0; k < 620; k++) {
        const t = Math.pow(Math.random(), 1.15) * (L - .15), env = Math.min(1, t / .35) * Math.pow(1 - t / L, .8), p = Math.floor(t * r);
        const len = r * (.008 + Math.random() * .014), amp = env * (.3 + Math.random() * .6); let lp = 0; const kf = .25 + Math.random() * .45;
        for (let i = 0; i < len * 3; i++) { lp += kf * ((Math.random() * 2 - 1) - lp); d[p + i] += lp * amp * Math.exp(-i / len * 1.6); }
      }
    }
    return this._cl = buf;
  },
  play(n) {
    if (!this.init() || this.cfg.mute) return;
    const b = this.b.bind(this);
    switch (n) {
      case 'correct': b(0, .09, 'bandpass', 2200, { g: 1.3, q: 2 }); b(.1, .14, 'bandpass', 4200, { g: 1.5, q: 2 }); b(.12, .7, 'highpass', 7000, { g: .32, a: .03 }); break;
      case 'wrong': b(0, .24, 'lowpass', 260, { g: 3.6 }); b(0, .2, 'bandpass', 520, { g: .5, q: 3 }); b(.25, .42, 'lowpass', 170, { g: 4.5 }); b(.25, .36, 'bandpass', 340, { g: .6, q: 3 }); break;
      case 'tick': b(0, .05, 'bandpass', 2600, { g: 1.6, q: 5 }); break;
      case 'last': b(0, .1, 'bandpass', 3600, { g: 2, q: 4 }); b(0, .12, 'lowpass', 300, { g: 1 }); break;
      case 'timeup': for (let i = 0; i < 3; i++) { b(i * .22, .3, 'lowpass', 420, { g: 1.5 }); b(i * .22, .16, 'bandpass', 1500, { g: 1, q: 2 }); } break;
      case 'start': b(0, .95, 'bandpass', 220, { to: 5200, g: .9, a: .75, q: 1.4 }); b(.92, 1, 'lowpass', 150, { g: 2.6 }); b(.92, 1.7, 'highpass', 4800, { g: .42 }); break;
      case 'whoosh': b(0, .45, 'bandpass', 500, { to: 3400, g: .35, a: .2 }); break;
      case 'reveal': b(0, .35, 'bandpass', 900, { to: 6500, g: .5, a: .22 }); b(.33, .5, 'highpass', 6000, { g: .4 }); break;
      case 'points': for (let i = 0; i < 7; i++) b(.06 + i * .045 + Math.random() * .015, .06, 'bandpass', 4200 + Math.random() * 5000, { g: .8, q: 7 }); break;
      case 'minus': b(0, .2, 'bandpass', 2600, { to: 500, g: .6 }); break;
      case 'drum': for (let i = 0; i < 44; i++) b(i * .036, .06, 'bandpass', 420 + (i % 2) * 90, { g: .25 + i / 34, q: 1.2 }); b(1.6, .8, 'lowpass', 170, { g: 2.4 }); b(1.6, 1.5, 'highpass', 5000, { g: .5 }); break;
      case 'winner': for (let i = 0; i < 70; i++) b(i * .034, .06, 'bandpass', 400 + (i % 2) * 90, { g: .2 + i / 46, q: 1.2 }); b(1.2, 1.25, 'bandpass', 500, { to: 7000, g: .8, a: 1.1 });
        b(2.42, 1.2, 'lowpass', 140, { g: 3 }); b(2.42, 2.4, 'highpass', 4200, { g: .7 }); this.applause(2.6); break;
      case 'applause': this.applause(0); break;
    }
  },
  applause(at) { const s = this.ctx.createBufferSource(); s.buffer = this.clapBuf(); s.connect(this.sfxG); s.start(this.ctx.currentTime + at); }
};

/* ── Хранилище музыки (IndexedDB) ── */
const DB = {
  db: null, mem: null,
  open() {
    return this._p ||= new Promise(res => {
      const fail = () => { this.mem = { meta: new Map(), blob: new Map() }; res(); };
      try {
        const q = indexedDB.open('new-year-show', 1);
        q.onupgradeneeded = () => { q.result.createObjectStore('meta'); q.result.createObjectStore('blob'); };
        q.onsuccess = () => { this.db = q.result; res(); }; q.onerror = fail; q.onblocked = fail;
      } catch { fail(); }
    });
  },
  async op(store, mode, fn, memFn) {
    await this.open(); if (this.mem) return memFn(this.mem[store]);
    return new Promise((ok, no) => {
      const t = this.db.transaction(store, mode), r = fn(t.objectStore(store));
      t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || new Error('IndexedDB'));
    });
  },
  get(s, k) { return this.op(s, 'readonly', o => o.get(k), m => m.get(k)); },
  put(s, k, v) { return this.op(s, 'readwrite', o => o.put(v, k), m => { m.set(k, v); }); },
  del(s, k) { return this.op(s, 'readwrite', o => o.delete(k), m => { m.delete(k); }); }
};

const CLIP = 5;
const Music = {
  meta: {}, status: {}, buf: null, bufId: null, onchange: () => {}, src: null, token: 0,
  live: { st: 'idle' }, // idle | count | play | done
  /* Встроенные песни лежат в конце index.html; свой файл из IndexedDB имеет приоритет */
  own(i) { return BUILTIN[i] && { ...BUILTIN[i], start: STARTS[i], name: `${SONGS[i].artist} ${SONGS[i].title}` }; },
  async bytes(i) {
    if (!this.meta[i]?.builtin) return DB.get('blob', i);
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const el = document.getElementById('song-' + i); if (!el) return null;
    const s = atob(el.textContent), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u.buffer;
  },
  async load() {
    for (let i = 0; i < SONGS.length; i++) {
      let m = await DB.get('meta', i).catch(() => null); if (!m || m.builtin) { const o = this.own(i); m = o && { ...o, start: m?.start ?? o.start }; }
      if (m) { this.meta[i] = m; this.status[i] = 'stored'; } else { delete this.meta[i]; this.status[i] = 'none'; }
    }
    this.onchange();
  },
  async decode(ab) { const x = Sound.init(); return new Promise((ok, no) => { const p = x.decodeAudioData(ab, ok, no); p && p.catch(no); }); },
  async buffer(i) {
    if (this.bufId === i && this.buf) return this.buf;
    const ab = await this.bytes(i); if (!ab) throw new Error('Файл не найден в хранилище');
    const b = await this.decode(ab.slice(0)); this.buf = b; this.bufId = i; return b;
  },
  async import(i, file) {
    this.status[i] = 'checking'; this.onchange();
    try {
      const ab = await file.arrayBuffer(); let b;
      try { b = await this.decode(ab.slice(0)); } catch { throw new Error('не удалось прочитать звук. Сохраните песню в MP3 и попробуйте снова'); }
      if (b.duration < 1) throw new Error('запись короче одной секунды');
      const old = this.meta[i];
      const m = { name: file.name, size: ab.byteLength, type: file.type, dur: b.duration, peaks: this.peaks(b), start: clamp(old && !old.builtin ? old.start : STARTS[i], 0, Math.max(0, b.duration - CLIP)), cover: await this.cover(ab) };
      await DB.put('blob', i, ab); await DB.put('meta', i, m);
      this.meta[i] = m; this.buf = b; this.bufId = i; this.status[i] = this.silent(b, m.start) ? 'silent' : 'ok'; this.onchange(); return m;
    } catch (e) { this.status[i] = this.meta[i] ? 'stored' : 'none'; this.onchange(); throw e; }
  },
  async check(i) {
    if (!this.meta[i]) { this.status[i] = 'none'; return false; }
    this.status[i] = 'checking'; this.onchange();
    try { const b = await this.buffer(i); this.status[i] = this.silent(b, this.meta[i].start) ? 'silent' : 'ok'; } catch { this.status[i] = 'err'; }
    this.onchange(); return this.status[i] === 'ok';
  },
  async checkAll() { let n = 0; for (let i = 0; i < SONGS.length; i++) if (await this.check(i)) n++; return n; },
  silent(b, s) { const d = b.getChannelData(0), r = b.sampleRate; let p = 0; for (let k = Math.floor(s * r), e = Math.min(d.length, k + CLIP * r); k < e; k += 7) p = Math.max(p, Math.abs(d[k])); return p < .01; },
  peaks(b, n = 240) {
    const d = b.getChannelData(0), st = d.length / n, o = [];
    for (let i = 0; i < n; i++) { let p = 0; for (let k = Math.floor(i * st); k < (i + 1) * st && k < d.length; k += 11) p = Math.max(p, Math.abs(d[k])); o.push(+p.toFixed(2)); }
    return o;
  },
  /* Обложка из тега ID3v2 (APIC), если она есть в MP3 */
  async cover(ab) {
    try {
      const u = new Uint8Array(ab), v = new DataView(ab); if (u[0] !== 73 || u[1] !== 68 || u[2] !== 51 || u[3] < 3) return null;
      const sync = p => (u[p] << 21) | (u[p + 1] << 14) | (u[p + 2] << 7) | u[p + 3], end = 10 + sync(6);
      let p = 10; if (u[5] & 64) p += u[3] === 4 ? sync(10) : v.getUint32(10) + 4;
      while (p + 10 < end && u[p]) {
        const id = String.fromCharCode(...u.slice(p, p + 4)), len = u[3] === 4 ? sync(p + 4) : v.getUint32(p + 4);
        if (id === 'APIC') {
          let q = p + 10; const enc = u[q++]; let mime = ''; while (u[q]) mime += String.fromCharCode(u[q++]); q += 2;
          if (enc === 1 || enc === 2) { while (u[q] || u[q + 1]) q += 2; q += 2; } else { while (u[q]) q++; q++; }
          const bmp = await createImageBitmap(new Blob([u.slice(q, p + 10 + len)], { type: mime || 'image/jpeg' })), c = document.createElement('canvas');
          c.width = c.height = 360; const s = Math.min(bmp.width, bmp.height);
          c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 360, 360); return c.toDataURL('image/jpeg', .82);
        }
        p += 10 + len;
      }
    } catch { /* обложка необязательна */ }
    return null;
  },
  async setStart(i, s) { const m = this.meta[i]; if (!m) return; m.start = Math.round(clamp(s || 0, 0, Math.max(0, m.dur - CLIP)) * 10) / 10; await DB.put('meta', i, m); this.onchange(); },
  async remove(i) { await DB.del('blob', i); await DB.del('meta', i); if (this.own(i)) this.meta[i] = this.own(i); else delete this.meta[i]; this.status[i] = this.meta[i] ? 'stored' : 'none'; if (this.bufId === i) this.buf = this.bufId = null; this.onchange(); },
  stop(st = 'idle') { this.token++; if (this.src) { this.src.onended = null; try { this.src.stop(); } catch { /* уже остановлен */ } this.src = null; } this.set({ st }); },
  set(l) { this.live = l; this.onlive && this.onlive(); },
  onlive: null,
  /* Воспроизводит ровно 5 секунд; before = обратный отсчёт 3-2-1 */
  async play(i, { before = 0, silentUI = false } = {}) {
    this.stop(); const tk = this.token, put = l => { if (!silentUI) this.set(l); };
    const x = Sound.init(); const ready = this.buffer(i); ready.catch(() => {});
    for (let n = before; n > 0; n--) { put({ st: 'count', n }); Sound.play(n === 1 ? 'last' : 'tick'); await new Promise(r => setTimeout(r, 900)); if (tk !== this.token) return false; }
    let b; try { b = await ready; } catch (e) { if (tk === this.token) { this.status[i] = 'err'; this.set({ st: 'idle' }); this.onchange(); } throw e; }
    if (tk !== this.token) return false;
    const s = x.createBufferSource(), g = x.createGain(), t = x.currentTime + .05, off = Math.min(this.meta[i].start, Math.max(0, b.duration - .5)), d = Math.min(CLIP, b.duration - off);
    s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .03); g.gain.setValueAtTime(1, t + d - .12); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(g); g.connect(this.musG_()); g.connect(Sound.an); s.start(t, off, d); this.src = s;
    put({ st: 'play', end: Date.now() + 50 + d * 1000, d });
    return new Promise(r => { s.onended = () => { if (tk === this.token) { this.src = null; put({ st: 'done' }); } r(true); }; });
  },
  musG_() { return Sound.musG; },
  levels(n = 44) {
    if (!this.src) return null; const a = Sound.an, f = this._f ||= new Uint8Array(a.frequencyBinCount); a.getByteFrequencyData(f);
    const o = []; for (let i = 0; i < n; i++) { const lo = Math.floor(2 * Math.pow(300, i / n)), hi = Math.max(lo + 1, Math.floor(2 * Math.pow(300, (i + 1) / n))); let m = 0; for (let k = lo; k < hi; k++) m = Math.max(m, f[k] || 0); o.push(m); }
    return o;
  }
};
