'use strict';
/* Сцена. Рисует только «безопасный» вид view: ответов в нём нет, пока ведущий их не открыл.
   Один и тот же код работает и у ведущего, и на экране зрителей. */
const words = t => esc(t).split(' ').map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(' ');
const ball = (i, cls = '') => `<img class="ball ${cls}" src="${ASSETS['b' + i]}" alt="">`;

const SCREENS = {
  bare: () => ['<div></div>', {}],
  poster: v => [`<div class="center"><div class="logo" data-r="t"></div></div>`, {
    t: `<p class="logo-top">Семейное шоу</p><h1>Новый год<b>2027</b></h1><p class="logo-sub">${v.started ? 'Играют все поколения сразу' : 'Скоро начинаем. Занимайте места!'}</p>` }],
  hub: v => [`<div class="center wide"><h2 class="ttl">Программа вечера</h2><ol class="prog" data-r="l"></ol></div>`, {
    l: v.b.list.map((c, i) => `<li class="${c.done ? 'done' : c.skipped ? 'skip' : c.next ? 'next' : ''}" style="--i:${i}"><i>${i + 1}</i><span>${esc(c.title)}</span><em>${c.done ? 'сыграно' : c.skipped ? 'пропущено' : c.next ? 'дальше' : ''}</em></li>`).join('') }],
  intro: v => [`<div class="center wide intro"><p class="num">Конкурс ${v.n} из ${CONTESTS.length}</p><h1 class="big">${words(v.title)}</h1><p class="sub">${esc(v.sub)}</p><div class="rules"><div><h3>Правила</h3><ol>${v.b.rules.map((r, i) => `<li style="--i:${i}">${esc(r)}</li>`).join('')}</ol></div><div><h3>Понадобится</h3><ul>${v.b.props.map((r, i) => `<li style="--i:${i + 3}">${esc(r)}</li>`).join('')}</ul></div></div></div>`, {}],
  warmup: v => [`<div class="q"><p class="cat">${esc(v.b.cat)}</p><h2 class="qq ${v.b.q.length > 85 ? 'long' : ''}">${words(v.b.q)}</h2><div class="ans" data-r="a"></div><div class="who" data-r="w"></div></div>`, {
    a: v.b.shown ? `<div class="plate"><strong>${esc(v.b.a)}</strong><span>${esc(v.b.note)}</span></div>` : '',
    w: v.b.win != null ? `<p class="turn ok">${ball(v.b.win)}<b>${esc(v.players[v.b.win].name)}</b> забирает балл</p>` : v.b.shown ? '' : v.b.sel != null ? `<p class="turn">${ball(v.b.sel)}Отвечает <b>${esc(v.players[v.b.sel].name)}</b></p>` : `<p class="turn dim">${v.b.wrong.length ? 'Право ответа у остальных' : 'Знаете ответ? Поднимайте руку!'}</p>` }],
  song: v => [`<div class="q song"><div class="deck" data-r="d"></div><canvas class="viz"></canvas><div class="ans" data-r="a"></div></div>`, {
    d: v.b.shown ? `<div class="cover">${v.b.cover ? `<img src="${esc(v.b.cover)}" alt="">` : `<div class="sleeve" style="--a:${v.b.hue[0]};--b:${v.b.hue[1]}"><i></i><b>${esc(v.b.title.replace(/[«»]/g, ''))}</b></div>`}</div>` :
      v.b.play.st === 'count' ? `<div class="cnt" data-n="${v.b.play.n}">${v.b.play.n}</div>` :
      `<div class="disc ${v.b.play.st === 'play' ? 'spin' : ''}"><svg viewBox="0 0 100 100"><circle class="trk" cx="50" cy="50" r="47"/><circle class="arc" pathLength="100" cx="50" cy="50" r="47"/></svg><b class="sec">${v.b.play.st === 'done' ? '?' : v.b.play.st === 'play' ? '5' : '?'}</b></div>`,
    a: v.b.shown ? `<div class="plate two"><div><span>Исполнитель</span><strong>${esc(v.b.artist)}</strong>${v.b.aw.a != null ? `<em>${ball(v.b.aw.a)}${esc(v.players[v.b.aw.a].name)} +1</em>` : ''}</div><div><span>Песня</span><strong>${esc(v.b.title)}</strong>${v.b.aw.t != null ? `<em>${ball(v.b.aw.t)}${esc(v.players[v.b.aw.t].name)} +1</em>` : ''}</div></div>` :
      `<p class="turn dim">${{ idle: 'Приготовьтесь слушать', count: 'Внимание…', play: 'Слушаем!', done: 'Кто поёт и что за песня?' }[v.b.play.st]}</p>` }],
  truth: v => [`<div class="q"><h2 class="qq">${words(v.b.q)}</h2><div class="ans" data-r="a"></div><div class="votes" data-r="v"></div></div>`, {
    a: v.b.shown ? `<div class="plate verdict ${v.b.a ? 'yes' : 'no'}"><strong>${v.b.a ? 'Правда' : 'Ложь'}</strong><span>${esc(v.b.note)}</span></div>` : '<p class="pl"><b>Правда</b><i>или</i><b>Ложь</b></p>',
    v: v.players.map((p, i) => { const a = v.b.ans[i]; return `<span class="vote ${a == null ? '' : v.b.shown ? (a === 'ok' ? 'ok' : 'no') : 'in'}">${ball(i)}${v.b.shown ? (a === 'ok' ? ico('check') : a === 'no' ? ico('x') : '') : a ? ico('check') : ''}</span>`; }).join('') }],
  memory: v => [`<div class="q mem"><div class="bigt" data-r="t"></div><div class="items" data-r="i"></div></div>`, {
    t: v.b.step === 'show' ? '<h2 class="ttl">Запоминайте!</h2>' : v.b.step === 'check' ? '<h2 class="ttl">Проверяем!</h2>' : `<h2 class="ttl">Пишем всё, что запомнили</h2>${bigTimer()}`,
    i: v.b.step === 'write' ? '' : v.b.real ? `<p class="turn dim">${v.b.step === 'show' ? 'Смотрите на поднос' : 'Сверяемся с подносом'}</p>` : v.b.items.map((x, i) => `<figure style="--i:${i}"><svg viewBox="0 0 128 128">${ITEM_SVG[ITEMS[x][0]]}</svg><figcaption>${ITEMS[x][1]}</figcaption></figure>`).join('') }],
  words: v => [`<div class="q wt"><div class="tree">${[[0], [1, 2], [3, 4, 5], [6, 7, 8, 9]].map(r => `<div>${r.map(k => `<span style="--i:${k}">${ball([0, 1, 2, 4, 1, 0, 2, 0, 1, 4][k])}<b>${TREE_WORD[k]}</b></span>`).join('')}</div>`).join('')}</div><div class="side" data-r="s"></div></div>`, {
    s: v.b.step === 'check' ? `<h2 class="ttl">Например</h2><p class="ex">${TREE_EXAMPLES.map((w, i) => `<span style="--i:${i}">${w}</span>`).join('')}</p>` :
      `<h2 class="ttl">Составляем слова</h2>${bigTimer()}<p class="turn dim">Каждую букву можно взять один раз</p>` }],
  explain: v => [`<div class="q"><div class="bigt" data-r="p"></div><div class="ans" data-r="a"></div></div>`, {
    p: `<p class="cat">Объясняет</p><h2 class="hero">${ball(v.b.who)}${esc(v.players[v.b.who].name)}</h2>${v.b.shown ? '' : bigTimer()}`,
    a: v.b.shown ? `<div class="plate"><strong>${esc(v.b.word)}</strong><span>${v.b.g != null ? `Угадывает ${esc(v.players[v.b.g].name)}: обоим по баллу` : 'На этот раз слово не разгадали'}</span></div>` : '<p class="turn dim">Остальные угадывают вслух</p>' }],
  snow: v => [`<div class="q snowq"><div class="bigt" data-r="p"></div><div class="throws" data-r="g"></div></div>`, {
    p: v.b.all ? '<h2 class="ttl">Все броски сделаны!</h2>' : `<p class="cat">Бросает</p><h2 class="hero">${ball(v.b.cur)}${esc(v.players[v.b.cur].name)}</h2>`,
    g: v.b.r.map((r, i) => `<div class="tr ${i === v.b.cur && !v.b.all ? 'cur' : ''}">${ball(i)}<b>${esc(v.players[i].name)}</b><span>${r.map(x => `<i class="${x === 1 ? 'hit' : x === 0 ? 'miss' : ''}"></i>`).join('')}</span><em>${r.filter(x => x === 1).length}</em></div>`).join('') }],
  rating: v => [`<div class="center wide"><h2 class="ttl">${v.b.last ? 'Рейтинг перед финалом' : 'Промежуточный рейтинг'}</h2><div class="rate" data-r="l"></div></div>`, { l: table(v) }],
  final: v => [`<div class="fin" data-r="f"></div>`, { f: finalHTML(v) }]
};
const bigTimer = () => '<div class="bt"><b class="tm"></b></div>';
function table(v, cls = '') {
  const top = Math.max(1, ...v.players.map(p => p.score)), o = v.players.map((p, i) => ({ ...p, i })).sort((a, b) => a.place - b.place || a.i - b.i);
  return `<ol class="tbl ${cls}">${o.map((p, k) => `<li class="p${p.place}" style="--i:${k};--v:${Math.max(0, p.score) / top}"><i>${p.place}</i>${ball(p.i)}<b>${esc(p.name)}</b><span class="bar"></span><em>${p.score}</em></li>`).join('')}</ol>`;
}
function finalHTML(v) {
  const { step, reveal } = v.b;
  if (step === 'intro') return `<div class="center"><p class="num">Все конкурсы позади</p><h1 class="big">${words('И победителем становится…')}</h1></div>`;
  const st = [2, 1, 3].map(pl => { const g = v.players.map((p, i) => ({ ...p, i })).filter(p => p.place === pl), on = reveal.includes(pl) && g.length; const now = step === pl;
    return `<div class="ped s${pl} ${on ? 'on' : ''} ${now ? 'now' : ''} n${Math.min(4, g.length)}">${on ? `<div class="win">${pl === 1 ? '<div class="rays"></div>' : ''}<div class="balls">${g.slice(0, 8).map(p => ball(p.i)).join('')}</div>${g.map(p => `<b>${esc(p.name)}</b>`).join('')}<em>${pts(g[0].score)}</em></div>` : ''}<div class="blk"><img src="${ASSETS['p' + pl]}" alt=""><i>${pl}</i></div></div>`; }).join('');
  if (step !== 'table') return `<h2 class="ttl ft">${step === 1 ? (v.players.filter(p => p.place === 1).length > 1 ? 'Победители шоу!' : 'Победитель шоу!') : `${step}-е место`}</h2><div class="pods">${st}</div>`;
  return `<div class="fsplit"><div class="fl"><h2 class="ttl">С Новым 2027 годом!</h2><p class="greet">${GREETING}</p><div class="pods still">${st}</div></div><div class="fr"><h2 class="ttl">Итоги шоу</h2>${table(v, 'tight')}</div></div>`;
}

class Stage {
  constructor(el) {
    this.el = el; el.innerHTML = '<div class="bg"></div><div class="lights"></div><canvas class="fx"></canvas><div class="layers"></div><header class="hd" data-r="h"></header><footer class="chips"></footer><div class="sweep"></div>';
    this.layers = $('.layers', el); this.fx = new FX($('.fx', el)); this.hd = $('.hd', el); this.chips = $('.chips', el); this.prev = null; this.lv = null; this.sm = [];
    new ResizeObserver(() => this.size()).observe(el); this.size(); this.draw = this.draw.bind(this); requestAnimationFrame(this.draw);
  }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight, p = w / h < 1.15; const nc = this.el.classList.contains('nochips');
    this.el.classList.toggle('portrait', p); this.el.style.setProperty('--u', (p ? Math.min(w / 66, h / (nc ? 66 : 112)) : Math.min(w / 160, h / 90)) + 'px');
  }
  render(v) {
    this.v = v; this.fx.on = v.fx !== false; this.el.classList.toggle('calm', v.fx === false);
    const [sk, reg] = SCREENS[v.kind](v), key = v.key;
    patch(this.layers, key, sk, reg, html => {
      const old = this.layers.lastElementChild; $$('.layer', this.layers).forEach(l => { if (l !== old) l.remove(); });
      if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 620); }
      const l = document.createElement('section'); l.className = `layer k-${v.kind}${old ? '' : ' first'}`; l.innerHTML = html; this.layers.append(l); this.layers._scope = l;
      if (v.kind === 'intro' || v.kind === 'final') { const s = $('.sweep', this.el); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); }
    });
    const game = !!v.game; this.el.classList.toggle('game', game);
    const hd = game ? `<b>${esc(v.title)}</b><span>${esc(v.prog || '')}</span>${v.timer.show && !v.bigTimer ? '<div class="ht"><u></u><b class="tm"></b></div>' : ''}` : '';
    if (this._hd !== hd) this.hd.innerHTML = this._hd = hd;
    if (game) {
      if (this.chips.children.length !== v.players.length) this.chips.innerHTML = v.players.map(() => '<div class="chip"></div>').join('');
      v.players.forEach((p, i) => {
        const c = this.chips.children[i], html = `${ball(i)}<b>${esc(p.name)}</b><em>${p.score}</em><small>${p.place} место</small>`; if (c._h !== html) c.innerHTML = c._h = html;
        c.className = `chip${p.place === 1 && p.score > 0 ? ' lead' : ''}${v.b.sel === i ? ' sel' : ''}${v.b.wrong?.includes(i) ? ' off' : ''}`;
        const d = this.prev ? p.score - this.prev[i] : 0;
        if (d > 0) { c.animate([{ transform: 'none' }, { transform: 'translateY(-14%) scale(1.09)', offset: .3 }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }); const f = document.createElement('i'); f.className = 'plus'; f.textContent = '+' + d; c.append(f); setTimeout(() => f.remove(), 1300); }
      });
    }
    this.prev = v.players.map(p => p.score);
    const fk = v.kind === 'final' ? v.b.step : null;
    if (fk !== this.fk) { this.fk = fk; if (fk === 1 && !reduced) { [2300, 3000, 3900, 5200].forEach(t => setTimeout(() => this.fk === 1 && this.fx.confetti(170), v.quick ? 0 : t)); } if (fk === 'table') this.fx.confetti(120); }
    this.tick();
  }
  tick() {
    const v = this.v; if (!v) return; const t = v.timer, left = t.run ? Math.max(0, (t.end - Date.now()) / 1000) : t.left, s = Math.ceil(left - .02);
    for (const e of $$('.tm', this.el)) { const x = s <= 0 && t.used ? 'Время!' : mmss(Math.max(0, s)); if (e.textContent !== x) e.textContent = x; const b = e.parentElement; b.style.setProperty('--p', t.dur ? left / t.dur : 0); b.classList.toggle('hot', t.run && s <= 5); b.classList.toggle('zero', s <= 0 && !!t.used); }
    if (v.kind === 'song' && v.b.play.st === 'play') { const l = Math.max(0, (v.b.play.end - Date.now()) / 1000), a = $('.arc', this.el), b = $('.sec', this.el); if (a) a.style.strokeDashoffset = 100 - 100 * l / v.b.play.d; if (b) b.textContent = Math.max(0, Math.ceil(l)); }
  }
  draw() {
    requestAnimationFrame(this.draw); this.tick(); const c = this.layers._scope && $('.viz', this.layers._scope); if (!c || !c.clientWidth) return;
    const k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const g = c.getContext('2d'), n = 44, t = performance.now() / 1000; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const src = Math.abs(i - (n - 1) / 2) * 2 | 0, idle = .05 + .03 * Math.sin(t * 1.6 + i * .5), aim = this.lv ? Math.max(.05, Math.pow((this.lv[Math.min(n - 1, src)] || 0) / 255, 1.5)) : idle;
      this.sm[i] = (this.sm[i] || 0) + (aim - (this.sm[i] || 0)) * (aim > (this.sm[i] || 0) ? .5 : .14);
      const bw = w / n, bh = Math.max(bw * .4, this.sm[i] * h * .96), x = i * bw + bw * .22; g.fillStyle = this.lv ? (this.sm[i] > .6 ? '#fbe9bd' : '#d9a441') : 'rgba(217,164,65,.45)';
      g.beginPath(); g.roundRect(x, (h - bh) / 2, bw * .56, bh, bw * .28); g.fill();
    }
  }
}
