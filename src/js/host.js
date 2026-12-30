'use strict';
/* ═════════ Состояние игры ═════════ */
const N = 8, KEY = 'nys.game';
const eight = v => Array(N).fill(v);
const freshC = id => ({ phase: 'intro', done: false, skipped: false, ...{
  warmup: () => ({ i: 0, q: {} }),
  songs: () => ({ i: 0, order: shuffle(SONGS.map((_, i) => i)), r: {} }),
  truth: () => ({ i: 0, r: {} }),
  memory: () => ({ step: 'show', set: shuffle(ITEMS.map((_, i) => i)).slice(0, 10), real: false, cnt: eight(0) }),
  words: () => ({ step: 'write', cnt: eight(0), found: [] }),
  explain: () => ({ i: 0, order: shuffle([...Array(N).keys()]), deck: shuffle(WORDS.map((_, i) => i)), used: 1, r: {} }),
  snow: () => ({ cur: 0, r: Array.from({ length: N }, () => eight(null).slice(0, 5)) })
}[id]() });
const fresh = () => ({ v: 1, players: eight('').map(() => ({ name: '' })), screen: 'setup', cur: null, back: null, after: null, finalStep: 0, adj: eight(0),
  c: Object.fromEntries(CONTESTS.map(c => [c.id, freshC(c.id)])), timer: { dur: 20, left: 20, end: 0, run: false, used: false } });
let S = null, HIST = [];
const UI = { peek: false, sel: null, big: false, fx: lsGet('nys.fx', true), modal: null, tv: false };

/* Проверка чужого файла: всё незнакомое заменяется безопасными значениями */
function sanitize(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.players) || o.players.length !== N || typeof o.c !== 'object') throw new Error('Это не копия игры «Новый год 2027»');
  const f = fresh(), num = (x, a, b, d) => Number.isFinite(+x) && x !== null ? clamp(Math.round(+x), a, b) : d, pid = x => x == null ? null : num(x, 0, N - 1, null);
  const perm = (a, n, d) => Array.isArray(a) && a.length === n && new Set(a).size === n && a.every(x => Number.isInteger(x) && x >= 0 && x < n) ? a : d;
  f.players = o.players.map(p => ({ name: String(p?.name ?? '').slice(0, 18) }));
  f.screen = ['setup', 'hub', 'contest', 'rating', 'final'].includes(o.screen) ? o.screen : 'hub';
  f.cur = o.cur in CID ? o.cur : null; if (f.screen === 'contest' && !f.cur) f.screen = 'hub';
  f.back = ['hub', 'contest', 'final'].includes(o.back) ? o.back : null; f.after = o.after in CID ? o.after : null; f.finalStep = num(o.finalStep, 0, 4, 0);
  f.adj = eight(0).map((_, i) => num(o.adj?.[i], -999, 999, 0));
  for (const { id } of CONTESTS) {
    const s = o.c[id] || {}, d = f.c[id]; d.phase = s.phase === 'play' ? 'play' : 'intro'; d.done = !!s.done; d.skipped = !!s.skipped;
    if ('i' in d) d.i = num(s.i, 0, LEN[id] - 1, 0);
    if (id === 'warmup') for (let k = 0; k < LEN.warmup; k++) { const q = s.q?.[k]; if (q) d.q[k] = { win: pid(q.win), wrong: (Array.isArray(q.wrong) ? q.wrong : []).map(pid).filter(x => x != null), shown: !!q.shown }; }
    if (id === 'songs') { d.order = perm(s.order, SONGS.length, d.order); for (let k = 0; k < SONGS.length; k++) { const q = s.r?.[k]; if (q) d.r[k] = { a: pid(q.a), t: pid(q.t), shown: !!q.shown, n: num(q.n, 0, 99, 0) }; } }
    if (id === 'truth') for (let k = 0; k < FACTS.length; k++) { const q = s.r?.[k]; if (q) d.r[k] = { shown: !!q.shown, ans: eight(null).map((_, i) => typeof q.ans?.[i] === 'boolean' ? q.ans[i] : null) }; }
    if (id === 'memory' || id === 'words') { d.step = ['show', 'write', 'check'].includes(s.step) ? s.step : d.step; d.cnt = eight(0).map((_, i) => num(s.cnt?.[i], 0, 10, 0)); }
    if (id === 'memory') { d.real = !!s.real; if (Array.isArray(s.set) && s.set.length === 10 && s.set.every(x => ITEMS[x])) d.set = s.set; }
    if (id === 'words') d.found = (Array.isArray(s.found) ? s.found : []).map(String).filter(w => /^[а-яё]{3,10}$/.test(w)).slice(0, 60);
    if (id === 'explain') { d.order = perm(s.order, N, d.order); d.deck = perm(s.deck, WORDS.length, d.deck); d.used = num(s.used, 1, WORDS.length, 1); for (let k = 0; k < N; k++) { const q = s.r?.[k]; if (q) d.r[k] = { w: num(q.w, 0, WORDS.length - 1, 0), g: pid(q.g), shown: !!q.shown }; } }
    if (id === 'snow') { d.cur = num(s.cur, 0, N, 0); d.r = d.r.map((r, i) => r.map((_, k) => s.r?.[i]?.[k] === 1 ? 1 : s.r?.[i]?.[k] === 0 ? 0 : null)); }
  }
  const t = o.timer || {}; f.timer = { dur: num(t.dur, 5, 900, 20), left: Math.max(0, +t.left || 0), end: 0, run: false, used: !!t.used };
  if (t.run && t.end) f.timer.left = Math.max(0, Math.min(f.timer.dur, (t.end - (o.savedAt || Date.now())) / 1000));
  return f;
}
const LEN = { warmup: QUESTIONS.length, songs: SONGS.length, truth: FACTS.length, explain: N };

/* ═════════ Подсчёт: баллы всегда выводятся из ответов, поэтому не бывает двойных начислений ═════════ */
function by(id) {
  const o = eight(0), c = S.c[id], add = p => { if (p != null) o[p]++; };
  if (id === 'warmup') Object.values(c.q).forEach(q => add(q.win));
  if (id === 'songs') Object.values(c.r).forEach(q => { add(q.a); add(q.t); });
  if (id === 'truth') Object.entries(c.r).forEach(([k, q]) => q.shown && q.ans.forEach((a, i) => a === FACTS[k].a && o[i]++));
  if (id === 'memory' || id === 'words') c.cnt.forEach((n, i) => o[i] = n);
  if (id === 'explain') Object.entries(c.r).forEach(([k, q]) => { if (q.g != null) { add(q.g); o[c.order[k]]++; } });
  if (id === 'snow') c.r.forEach((r, i) => o[i] = r.filter(x => x === 1).length);
  return o;
}
function totals() { const t = [...S.adj]; for (const c of CONTESTS) by(c.id).forEach((n, i) => t[i] += n); return t; }
const placesOf = t => { const u = [...new Set(t)].sort((a, b) => b - a); return t.map(x => u.indexOf(x) + 1); };
const cq = () => { const c = S.c.warmup; return c.q[c.i] ||= { win: null, wrong: [], shown: false }; };
const cs = () => { const c = S.c.songs, k = c.order[c.i]; return [k, c.r[k] ||= { a: null, t: null, shown: false, n: 0 }]; };
const ct = () => { const c = S.c.truth; return c.r[c.i] ||= { ans: eight(null), shown: false }; };
const ce = () => { const c = S.c.explain; return c.r[c.i] ||= { w: c.deck[c.used++ % WORDS.length], g: null, shown: false }; };
const finalSteps = () => { const p = placesOf(totals()), o = ['intro']; for (const k of [3, 2, 1]) if (p.includes(k)) o.push(k); return [...o, 'table']; };
const nextContest = () => CONTESTS.find(c => !S.c[c.id].done && !S.c[c.id].skipped)?.id || null;

/* ═════════ Безопасный вид для сцены ═════════ */
function view() {
  const tot = totals(), pl = placesOf(tot), T = S.timer, c = S.cur && S.c[S.cur], m = S.cur && CONTESTS[CID[S.cur]];
  const v = { kind: 'poster', key: 'poster', b: {}, fx: UI.fx, started: S.players[0].name !== '', players: S.players.map((p, i) => ({ name: p.name, score: tot[i], place: pl[i] })), timer: { ...T, show: false } };
  if (S.screen === 'hub') { const nx = nextContest(); Object.assign(v, { kind: 'hub', key: 'hub', b: { list: CONTESTS.map(k => ({ title: k.title, done: S.c[k.id].done, skipped: S.c[k.id].skipped, next: k.id === nx })) } }); }
  if (S.screen === 'rating') Object.assign(v, { kind: 'rating', key: 'rating' + tot.join(), b: { last: !nextContest() } });
  if (S.screen === 'final') { const st = finalSteps(), k = Math.min(S.finalStep, st.length - 1); Object.assign(v, { kind: 'final', key: 'final' + (k === 0 ? 0 : k === st.length - 1 ? 't' : 'p'), b: { step: st[k], reveal: st.slice(1, k + 1).filter(x => x !== 'table') } }); }
  if (S.screen !== 'contest') return v;
  v.title = m.title; v.n = CID[S.cur] + 1;
  if (c.phase === 'intro') return Object.assign(v, { kind: 'intro', key: 'intro-' + S.cur, sub: m.sub, b: { rules: m.rules, props: m.props } });
  v.game = true; v.timer.show = T.run || T.used;
  if (S.cur === 'warmup') { const q = QUESTIONS[c.i], r = cq(); Object.assign(v, { kind: 'warmup', key: 'w' + c.i, prog: `Вопрос ${c.i + 1} из ${LEN.warmup}`, b: { cat: q.cat, q: q.q, shown: r.shown, sel: UI.sel, wrong: r.wrong, win: r.win, ...(r.shown ? { a: q.a, note: q.note } : {}) } }); }
  if (S.cur === 'songs') { const [k, r] = cs(), s = SONGS[k]; Object.assign(v, { kind: 'song', key: 's' + c.i, prog: `Песня ${c.i + 1} из ${LEN.songs}`, b: { shown: r.shown, play: Music.live, ...(r.shown ? { artist: s.artist, title: s.title, hue: s.hue, cover: Music.meta[k]?.cover || null, aw: { a: r.a, t: r.t } } : {}) } }); }
  if (S.cur === 'truth') { const f = FACTS[c.i], r = ct(); Object.assign(v, { kind: 'truth', key: 't' + c.i, prog: `Утверждение ${c.i + 1} из ${LEN.truth}`, b: { q: f.q, shown: r.shown, ans: r.ans.map(a => a == null ? null : r.shown ? (a === f.a ? 'ok' : 'no') : true), ...(r.shown ? { a: f.a, note: f.note } : {}) } }); }
  if (S.cur === 'memory') Object.assign(v, { kind: 'memory', key: 'm' + c.step, bigTimer: c.step === 'write', prog: { show: 'Запоминаем', write: 'Записываем', check: 'Проверяем' }[c.step], b: { step: c.step, real: c.real, items: c.step === 'write' ? [] : c.set } });
  if (S.cur === 'words') Object.assign(v, { kind: 'words', key: 'words', bigTimer: c.step === 'write', prog: c.step === 'check' ? 'Проверяем' : 'От трёх букв', b: { step: c.step } });
  if (S.cur === 'explain') { const r = ce(); Object.assign(v, { kind: 'explain', key: 'e' + c.i, bigTimer: !r.shown, prog: `Раунд ${c.i + 1} из ${N}`, b: { who: c.order[c.i], shown: r.shown, sel: c.order[c.i], ...(r.shown ? { word: WORDS[r.w], g: r.g } : {}) } }); }
  if (S.cur === 'snow') Object.assign(v, { kind: 'snow', key: 'snow', prog: c.cur < N ? `Игрок ${c.cur + 1} из ${N}` : '', b: { cur: Math.min(c.cur, N - 1), all: c.cur >= N, r: c.r, sel: c.cur < N ? c.cur : null } });
  if (v.kind === 'memory' && c.step === 'check' || v.kind === 'words' && c.step === 'check') v.timer.show = false;
  return v;
}

/* ═════════ Сохранение, отмена, экран зрителей ═════════ */
let quotaWarned = false;
function save() { S.savedAt = Date.now(); if (!lsSet(KEY, S) && !quotaWarned) { quotaWarned = true; toast('Браузер не даёт сохранять игру. Скачайте копию в меню «Игра»'); } lsSet('nys.hist', HIST.slice(-15)); }
function act(label, fn, { sfx } = {}) { HIST.push({ label, s: JSON.stringify({ ...S, timer: null }) }); if (HIST.length > 60) HIST.shift(); fn(); if (sfx) Sound.play(sfx); commit(); }
function undo() {
  const h = HIST.pop(); if (!h) return toast('Отменять пока нечего');
  const t = S.timer, was = S.screen + S.cur + JSON.stringify(S.c[S.cur]?.step ?? S.c[S.cur]?.i); S = JSON.parse(h.s); S.timer = t; UI.sel = null;
  if (was !== S.screen + S.cur + JSON.stringify(S.c[S.cur]?.step ?? S.c[S.cur]?.i)) { Music.stop(); timerSet(t.dur); }
  toast('Отменено: ' + h.label); commit();
}
function commit() { render(); save(); }
function snapshot(why) { const a = lsGet('nys.snaps', []); a.unshift({ t: Date.now(), why, s: { ...S, savedAt: Date.now() } }); lsSet('nys.snaps', a.slice(0, 8)); }

const Link = {
  win: null, src: null, seen: 0, bc: null,
  init() { try { this.bc = new BroadcastChannel('nys'); this.bc.onmessage = e => this.on(e.data, null); } catch { /* останется postMessage */ } addEventListener('message', e => this.on(e.data, e.source)); setInterval(() => { const on = Date.now() - this.seen < 4500; if (on !== UI.tv) { UI.tv = on; toast(on ? 'Экран зрителей подключён' : 'Экран зрителей закрыт'); render(); } }, 700); },
  on(d, src) { if (d?.nys !== 'hello') return; if (src) this.src = src; this.seen = Date.now(); if (d.need) this.send({ nys: 'view', v: LASTV }, src); },
  send(m) { const w = this.src || this.win; let ok = false; try { if (w && !w.closed) { w.postMessage(m, '*'); ok = true; } } catch { /* окно закрыто */ } if (!ok && this.bc) this.bc.postMessage(m); },
  open() { this.win = window.open(location.href.split('#')[0] + '#tv', 'nys-tv', 'popup,width=1280,height=720'); if (!this.win) toast('Браузер заблокировал окно. Разрешите всплывающие окна для этой страницы'); else this.win.focus(); }
};

/* ═════════ Таймер ═════════ */
function timerSet(d, go) { S.timer = { dur: d, left: d, end: go ? Date.now() + d * 1000 : 0, run: !!go, used: !!go }; lastTick = null; }
function timerToggle() { const t = S.timer; if (t.run) { t.left = Math.max(0, (t.end - Date.now()) / 1000); t.run = false; } else { if (t.left <= 0) t.left = t.dur; t.end = Date.now() + t.left * 1000; t.run = t.used = true; Sound.play('tick'); } lastTick = null; commit(); }
function timerAdd(d) { const t = S.timer; if (t.run) { t.end = Math.max(Date.now() + 1000, t.end + d * 1000); t.dur = Math.max(t.dur, Math.ceil((t.end - Date.now()) / 1000)); } else { t.left = clamp(Math.ceil(t.left) + d, 5, 900); t.dur = t.used ? Math.max(t.dur, t.left) : t.left; } commit(); }
let lastTick = null;
function pulse() {
  if (!S) return; const t = S.timer, left = t.run ? (t.end - Date.now()) / 1000 : t.left, o = $('#tmOut'), s = Math.max(0, Math.ceil(left - .02)); if (o && o.textContent !== mmss(s)) o.textContent = mmss(s);
  if (!t.run) return;
  if (s !== lastTick) { if (s <= 5 && s > 0) Sound.play(s === 1 ? 'last' : 'tick'); lastTick = s; }
  if (left <= 0) {
    t.run = false; t.left = 0; Sound.play('timeup');
    if (S.screen === 'contest' && S.cur === 'memory' && S.c.memory.step === 'show') { S.c.memory.step = 'write'; timerSet(90, true); }
    commit();
  }
}

/* ═════════ Ход игры ═════════ */
function enter(id) { S.screen = 'contest'; S.cur = id; S.after = S.back = null; UI.sel = null; UI.peek = UI.tv && UI.peek; Music.stop(); const c = S.c[id]; if (c.done || c.skipped) { c.phase = c.done ? c.phase : 'intro'; } timerSet(CONTESTS[CID[id]].time); snapshot('Начало конкурса «' + CONTESTS[CID[id]].title + '»'); if (id === 'songs' && Object.keys(Music.meta).length) Music.checkAll(); }
function moved() { UI.sel = null; if (!UI.tv) UI.peek = false; Music.stop(); timerSet(CONTESTS[CID[S.cur]].time); }
function goNext() {
  if (S.screen === 'setup') return;
  if (S.screen === 'hub' || (S.screen === 'rating' && !S.back)) { const n = nextContest(); return act(n ? 'переход к конкурсу' : 'переход к финалу', () => { if (n) enter(n); else { S.screen = 'final'; S.finalStep = 0; S.back = null; snapshot('Перед финалом'); } }, { sfx: n ? 'start' : 'whoosh' }); }
  if (S.screen === 'rating') return act('рейтинг', () => { S.screen = S.back; S.back = null; });
  if (S.screen === 'final') { const st = finalSteps(); if (S.finalStep >= st.length - 1) return; act('шаг финала', () => S.finalStep++); const k = st[S.finalStep]; Sound.play(k === 1 ? 'winner' : k === 'table' ? 'applause' : 'drum'); return; }
  const id = S.cur, c = S.c[id];
  if (c.phase === 'intro') return act('начало конкурса', () => { c.phase = 'play'; c.skipped = false; moved(); if (id === 'memory' && c.step === 'show') timerSet(60, true); if (id === 'words' && c.step === 'write') timerSet(180, true); }, { sfx: 'start' });
  const finish = () => act('завершение конкурса', () => { c.done = true; c.skipped = false; moved(); S.screen = 'rating'; S.after = id; S.back = null; }, { sfx: 'applause' });
  if ('i' in c) { if (c.i < LEN[id] - 1) return act('переход вперёд', () => { c.i++; moved(); }, { sfx: 'whoosh' }); return finish(); }
  if (id === 'memory') { if (c.step === 'show') return act('предметы скрыты', () => { c.step = 'write'; moved(); timerSet(90, true); }, { sfx: 'whoosh' }); if (c.step === 'write') return act('проверка', () => { c.step = 'check'; moved(); }, { sfx: 'reveal' }); return finish(); }
  if (id === 'words') { if (c.step === 'write') return act('проверка', () => { c.step = 'check'; moved(); }, { sfx: 'reveal' }); return finish(); }
  if (id === 'snow') { if (c.cur < N) return act('следующий игрок', () => { c.cur++; moved(); }, { sfx: 'whoosh' }); return finish(); }
}
function goPrev() {
  if (S.screen === 'final') { if (S.finalStep > 0) return act('шаг финала назад', () => S.finalStep--); return act('возврат к рейтингу', () => { S.screen = 'rating'; S.back = null; }); }
  if (S.screen === 'rating') { if (S.back) return goNext(); if (S.after) return act('возврат к конкурсу', () => { S.screen = 'contest'; S.cur = S.after; S.after = null; moved(); }); return act('возврат к программе', () => S.screen = 'hub'); }
  if (S.screen !== 'contest') return; const c = S.c[S.cur], back = (l, f) => act(l, () => { f(); moved(); });
  if (c.phase === 'intro') return back('возврат к программе', () => S.screen = 'hub');
  if ('i' in c && c.i > 0) return back('переход назад', () => c.i--);
  if (S.cur === 'memory' && c.step !== 'show') return back('шаг назад', () => c.step = c.step === 'check' ? 'write' : 'show');
  if (S.cur === 'words' && c.step === 'check') return back('шаг назад', () => c.step = 'write');
  if (S.cur === 'snow' && c.cur > 0) return back('предыдущий игрок', () => c.cur--);
  back('возврат к правилам', () => c.phase = 'intro');
}
function reveal() {
  if (S.screen !== 'contest' || S.c[S.cur].phase !== 'play') return; const r = { warmup: cq, songs: () => cs()[1], truth: ct, explain: ce }[S.cur]?.(); if (!r) return;
  if (S.cur === 'songs' && !r.shown) Music.stop(); if (S.timer.run) { S.timer.left = Math.max(0, (S.timer.end - Date.now()) / 1000); S.timer.run = false; }
  if (S.cur === 'songs' || S.cur === 'warmup') S.timer.used = false;
  const open = !r.shown; act(open ? 'показ ответа' : 'ответ скрыт', () => { r.shown = open; }, { sfx: open ? 'reveal' : null });
  if (open && S.cur === 'truth') { const f = FACTS[S.c.truth.i]; if (r.ans.includes(f.a)) setTimeout(() => Sound.play('points'), 550); }
}
async function playSong() {
  const [k, r] = cs(); if (!Music.meta[k]) return toast('Для этой песни нет файла. Откройте «Музыка» и добавьте его');
  if (Music.live.st === 'count' || Music.live.st === 'play') { Music.stop(); return; }
  r.n++; save(); try { await Music.play(k, { before: 3 }); } catch (e) { toast('Файл не воспроизводится: ' + e.message); }
}
const name = i => S.players[i].name;

/* ═════════ Действия кнопок ═════════ */
const A = {
  next: goNext, prev: goPrev, reveal, undo, play: playSong,
  stopTimer: timerToggle, tgl: timerToggle, tadd: d => timerAdd(+d), trst: () => { timerSet(S.timer.dur); commit(); },
  sel(i) { i = +i; const q = cq(); if (q.wrong.includes(i) && q.win !== i) return toast(`${name(i)}: ответ уже был`); UI.sel = UI.sel === i ? null : i; Sound.play('tick'); render(); },
  right() { const i = UI.sel, q = cq(); if (i == null) return; act(`+1 ${name(i)}`, () => { q.win = i; UI.sel = null; S.timer.run = S.timer.used = false; }, { sfx: 'correct' }); setTimeout(() => Sound.play('points'), 250); },
  wrong() { const i = UI.sel, q = cq(); if (i == null) return; act(`неверный ответ, ${name(i)}`, () => { if (!q.wrong.includes(i)) q.wrong.push(i); if (q.win === i) q.win = null; UI.sel = null; }, { sfx: 'wrong' }); },
  unwin() { act('балл снят', () => cq().win = null, { sfx: 'minus' }); },
  song(f, i) { i = +i; const r = cs()[1], off = r[f] === i; act(off ? `−1 ${name(i)}` : `+1 ${name(i)}`, () => r[f] = off ? null : i, { sfx: off ? 'minus' : 'correct' }); if (!off) setTimeout(() => Sound.play('points'), 250); },
  vote(i, v) { const r = ct(), b = v === '1'; act(`ответ, ${name(i)}`, () => r.ans[i] = r.ans[i] === b ? null : b, { sfx: 'tick' }); },
  cnt(i, d) { const c = S.c[S.cur], n = clamp(c.cnt[i] + +d, 0, 10); if (n === c.cnt[i]) return; act(`${d > 0 ? '+' : '−'}1 ${name(i)}`, () => c.cnt[i] = n, { sfx: d > 0 ? 'points' : 'minus' }); },
  real() { act('смена предметов', () => S.c.memory.real = !S.c.memory.real); },
  reset10() { act('новый набор предметов', () => S.c.memory.set = shuffle(ITEMS.map((_, i) => i)).slice(0, 10)); toast('Набор предметов обновлён'); },
  guess(i) { i = +i; const r = ce(), c = S.c.explain, off = r.g === i; act(off ? 'снято угадывание' : `+1 ${name(i)} и ${name(c.order[c.i])}`, () => { r.g = off ? null : i; if (!off) { r.shown = true; S.timer.run = S.timer.used = false; } }, { sfx: off ? 'minus' : 'correct' }); if (!off) setTimeout(() => Sound.play('points'), 250); },
  swap() { act('замена слова', () => { const c = S.c.explain; ce().w = c.deck[c.used++ % WORDS.length]; }); },
  throw(v) { const c = S.c.snow, r = c.r[c.cur], k = r.indexOf(null); if (k < 0) return; act(+v ? `попадание, ${name(c.cur)}` : `промах, ${name(c.cur)}`, () => { r[k] = +v; if (k === 4) S.timer.run = false; }, { sfx: +v ? 'correct' : 'wrong' }); },
  fixt(i, k) { const r = S.c.snow.r[i]; act(`правка броска, ${name(i)}`, () => r[k] = r[k] === null ? 1 : r[k] === 1 ? 0 : null); },
  cur(i) { act('смена игрока', () => { S.c.snow.cur = +i; moved(); }); },
  adj(i, d) { act(`${d > 0 ? '+' : '−'}1 ${name(i)}`, () => S.adj[i] += +d, { sfx: d > 0 ? 'points' : 'minus' }); },
  peek() { UI.peek = !UI.peek; render(); },
  skip() { const id = S.cur; act('пропуск конкурса', () => { S.c[id].skipped = true; S.c[id].done = false; const n = nextContest(); if (n) enter(n); else { S.screen = 'rating'; S.back = null; S.after = id; } }, { sfx: 'whoosh' }); toast('Конкурс пропущен. Вернуться к нему можно через «Программу»'); },
  rating() { if (S.screen === 'rating') { if (S.back) goNext(); return; } if (S.screen === 'setup') return; Music.stop(); act('показ рейтинга', () => { S.back = S.screen; S.screen = 'rating'; }, { sfx: 'whoosh' }); },
  open(id) { closeModal(); act('переход к конкурсу', () => enter(id), { sfx: 'start' }); },
  async again(id) { const back = UI.modal; if (!await ask(`Сыграть «${CONTESTS[CID[id]].title}» заново?`, 'Баллы за этот конкурс обнулятся. Это можно отменить.', 'Сыграть заново')) return openModal(back); act('перезапуск конкурса', () => { S.c[id] = freshC(id); enter(id); }, { sfx: 'start' }); },
  hub() { closeModal(); act('переход к программе', () => { S.screen = 'hub'; S.back = null; Music.stop(); timerSet(20); }); },
  final() { closeModal(); act('переход к финалу', () => { S.screen = 'final'; S.finalStep = 0; S.back = null; Music.stop(); snapshot('Перед финалом'); }, { sfx: 'whoosh' }); },
  tv: () => Link.open(), full: () => fullscreen(), big() { UI.big = !UI.big; render(); if (UI.big) wakeMini(); },
  modal: n => openModal(n), close: () => closeModal(), confirm: v => { const r = asker; asker = null; closeModal(); r?.(v === '1'); },
  mute() { Sound.cfg.mute = !Sound.cfg.mute; Sound.apply(); render(); if (UI.modal === 'sound') openModal('sound'); },
  test: n => Sound.play(n),
  fx() { UI.fx = !UI.fx; lsSet('nys.fx', UI.fx); render(); openModal('sound'); },
  pickSong(i) { fileFor = +i; $('#fSong').click(); }, pickMany() { $('#fMany').click(); },
  async tryClip(i) { if (Music.src) return Music.stop(); try { await Music.play(+i, { silentUI: true }); } catch (e) { toast('Не воспроизводится: ' + e.message); } },
  async delSong(i) { if (await ask('Удалить файл песни?', `${SONGS[i].artist}. ${BUILTIN[i] ? 'Вернётся встроенная запись.' : 'Сам файл на устройстве останется.'}`, 'Удалить')) await Music.remove(+i); openModal('music'); },
  async checkAll() { const n = await Music.checkAll(); toast(`Готово к игре: ${n} из ${SONGS.length}`); },
  export: () => exportGame(false), exportAll: () => exportGame(true), import: () => $('#fGame').click(),
  async snap(i) { const s = lsGet('nys.snaps', [])[i]; if (!s || !await ask('Вернуться к этой копии?', s.why + '. Текущие результаты заменятся, но это можно отменить.', 'Вернуться')) return openModal('session'); restore(s.s); },
  async newGame() { if (!await ask('Начать новую игру?', 'Баллы и ответы обнулятся. Имена игроков и музыка останутся. Копия текущей игры сохранится автоматически.', 'Начать новую')) return; snapshot('Перед новой игрой'); const n = S.players; HIST = []; S = fresh(); S.players = n; setupDrawn = false; Music.stop(); commit(); },
  png: savePNG, csv: saveCSV, applause: () => Sound.play('applause'),
  word() { addWord(); }, delword(w) { act('слово удалено', () => S.c.words.found = S.c.words.found.filter(x => x !== w)); }
};
let fileFor = 0, asker = null, setupDrawn = false;

function addWord() {
  const inp = $('#wIn'), w = inp.value.trim().toLowerCase(); if (!w) return; const need = {}, have = {}; for (const l of TREE_WORD.toLowerCase()) have[l] = (have[l] || 0) + 1; for (const l of w) need[l] = (need[l] || 0) + 1;
  const bad = [...new Set(w)].filter(l => need[l] > (have[l] || 0)), out = $('#wOut'); let msg;
  if (w.length < 3) msg = 'Нужно хотя бы три буквы'; else if (bad.length) msg = `«${w}» не получится: ${bad.map(l => have[l] ? `буква «${l}» только одна` : `нет буквы «${l}»`).join(', ')}`;
  else { msg = `«${w}» составить можно`; if (!S.c.words.found.includes(w) && S.c.words.found.length < 60) { S.c.words.found.push(w); save(); } }
  out.textContent = msg; Sound.play(bad.length || w.length < 3 ? 'wrong' : 'correct'); inp.value = ''; inp.focus();
}

/* ═════════ Копии игры ═════════ */
async function exportGame(withMusic) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'), head = { app: 'new-year-family-show', s: { ...S, savedAt: Date.now() }, music: [] };
  if (!withMusic) return download(`igra-2027_${stamp}.json`, new Blob([JSON.stringify(head)], { type: 'application/json' }));
  toast('Собираю копию с музыкой…'); const parts = []; for (let i = 0; i < SONGS.length; i++) { if (Music.meta[i]?.builtin) { head.music.push({ i, len: 0, m: { start: Music.meta[i].start } }); continue; } const ab = Music.meta[i] && await DB.get('blob', i); if (ab) { head.music.push({ i, len: ab.byteLength, m: Music.meta[i] }); parts.push(ab); } }
  const h = new TextEncoder().encode(JSON.stringify(head)), l = new Uint8Array(8); l.set([78, 89, 83, 49]); new DataView(l.buffer).setUint32(4, h.length); download(`igra-2027-s-muzykoi_${stamp}.nyshow`, new Blob([l, h, ...parts], { type: 'application/octet-stream' }));
}
async function importGame(file) {
  try {
    const m = new Uint8Array(await file.slice(0, 8).arrayBuffer()); let head, off = 0;
    if (m[0] === 78 && m[1] === 89 && m[2] === 83 && m[3] === 49) { const n = new DataView(m.buffer).getUint32(4); head = JSON.parse(await file.slice(8, 8 + n).text()); off = 8 + n; } else head = JSON.parse(await file.text());
    if (head?.app !== 'new-year-family-show') throw new Error('Это не копия игры «Новый год 2027»'); const s = sanitize(head.s);
    let bad = 0;
    for (const x of head.music || []) { const f = new File([file.slice(off, off + x.len)], String(x.m?.name || 'song').slice(0, 120)); off += x.len; if (!SONGS[x.i]) continue; try { if (x.len) await Music.import(x.i, f); await Music.setStart(x.i, +x.m.start || 0); } catch { bad++; } }
    restore(s, bad ? `Игра восстановлена, но песен с ошибкой: ${bad}` : 'Игра восстановлена');
  } catch (e) { toast('Не получилось открыть копию: ' + (e instanceof SyntaxError ? 'файл повреждён' : e.message)); }
}
function restore(s, msg = 'Игра восстановлена') { try { s = sanitize(s); } catch (e) { return toast(e.message); } if (S.screen !== 'setup') { snapshot('Перед восстановлением'); HIST.push({ label: 'восстановление копии', s: JSON.stringify({ ...S, timer: null }) }); } S = s; setupDrawn = false; UI.sel = null; Music.stop(); closeModal(); commit(); toast(msg); }

/* ═════════ Сохранение итогов ═════════ */
const ranked = () => { const t = totals(), p = placesOf(t); return S.players.map((x, i) => ({ i, name: x.name, score: t[i], place: p[i], by: CONTESTS.map(c => by(c.id)[i]), adj: S.adj[i] })).sort((a, b) => a.place - b.place || a.i - b.i); };
function saveCSV() { const q = s => `"${String(/^[=+\-@]/.test(s) && isNaN(s) ? "'" + s : s).replace(/"/g, '""')}"`; const rows = [['Место', 'Участник', ...CONTESTS.map(c => c.title), 'Поправка ведущего', 'Итого'], ...ranked().map(r => [r.place, r.name, ...r.by, r.adj, r.score])]; download('itogi-novyi-god-2027.csv', new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); }
async function savePNG() {
  await document.fonts.ready; const W = 1920, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const bg = await im(ASSETS.stage), balls = await Promise.all([...Array(N).keys()].map(i => im(ASSETS['b' + i]))); if (bg) g.drawImage(bg, 0, 0, W, H); g.fillStyle = 'rgba(3,20,13,.55)'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f5d998'; g.font = "78px 'Yeseva One'"; g.fillText('Новый год 2027', W / 2, 190); g.fillStyle = '#fbf1da'; g.font = "34px 'Golos Text'"; g.fillText('Итоги семейного шоу', W / 2, 256);
  ranked().forEach((r, k) => { const y = 300 + k * 82; g.fillStyle = r.place === 1 ? '#6f1021' : 'rgba(3,20,13,.88)'; g.beginPath(); g.roundRect(400, y, 1120, 72, 16); g.fill(); g.textAlign = 'left'; g.fillStyle = '#dba544'; g.font = "44px 'Yeseva One'"; g.fillText(r.place, 432, y + 38); if (balls[r.i]) g.drawImage(balls[r.i], 492, y + 7, 58, 58); g.fillStyle = '#fbf1da'; g.font = "600 36px 'Golos Text'"; g.fillText(r.name, 574, y + 38, 640); g.textAlign = 'right'; g.fillStyle = '#f5d998'; g.font = "42px 'Yeseva One'"; g.fillText(pts(r.score), 1486, y + 38); });
  c.toBlob(b => { download('itogi-novyi-god-2027.png', b); toast('Картинка с итогами сохранена'); }, 'image/png');
}

/* ═════════ Полный экран и сон ═════════ */
function fullscreen() { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) return (d.exitFullscreen || d.webkitExitFullscreen).call(d); const f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) { toast('Этот браузер не умеет полный экран. Поверните телефон и включите крупную сцену'); return; } Promise.resolve(f.call(e)).catch(() => toast('Браузер не разрешил полный экран. Попробуйте F11')); }
let wl = null; async function awake() { try { if (!wl && navigator.wakeLock && !document.hidden) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch { /* необязательная возможность */ } }
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
let miniT; function wakeMini() { const m = $('#mini'); m.classList.add('show'); clearTimeout(miniT); miniT = setTimeout(() => m.classList.remove('show'), 2600); }
