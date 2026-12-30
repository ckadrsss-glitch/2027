'use strict';
/* ═════════ Отрисовка пульта ═════════ */
let STAGE = null, LASTV = null;
const B = (a, label, cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-a="${a}" ${extra}>${label}</button>`;
const who = (i, a, on, dis) => `<button type="button" class="btn ${on ? 'on' : ''}" data-a="${a}:${i}" aria-pressed="${!!on}" ${dis ? 'disabled' : ''}>${ball(i)}<span>${esc(name(i))}</span></button>`;
const all = f => S.players.map((_, i) => f(i)).join('');

function render() {
  const v = view(); LASTV = v; const app = $('#app');
  app.classList.toggle('setup', S.screen === 'setup'); app.classList.toggle('big-stage', UI.big && S.screen !== 'setup');
  STAGE.el.classList.toggle('nochips', innerWidth <= 760 && !UI.big && S.screen !== 'setup'); STAGE.size();
  STAGE.render(S.screen === 'setup' ? { ...v, kind: 'bare', key: 'bare' } : v); Link.send({ nys: 'view', v });
  if (S.screen === 'setup') return drawSetup();
  setupDrawn = false; $('#setup').innerHTML = '';
  patch($('#top'), 'top', '<span class="brand">Новый год 2027</span><span data-r="b" style="display:contents"></span>', { b:
    B('modal:program', ico('list-checks') + '<span>Программа</span>', '', 'title="Программа вечера"') + B('rating', ico('trophy') + '<span>Рейтинг</span>', S.screen === 'rating' ? 'on' : '', 'title="Промежуточный рейтинг (R)"') + B('modal:music', ico('music') + '<span>Музыка</span>', '', 'title="Файлы песен"') +
    B('modal:results', ico('table') + '<span>Результаты</span>', '', 'title="Изменить результаты"') + B('modal:sound', ico(Sound.cfg.mute ? 'volume-x' : 'volume-2') + '<span>Звук</span>', '', 'title="Звук и громкость"') + B('tv', ico('monitor') + `<span>${UI.tv ? 'Зрители на связи' : 'Экран зрителей'}</span>`, UI.tv ? 'live' : '', 'title="Открыть экран зрителей"') +
    B('full', ico('maximize') + '<span>Во весь экран</span>', '', 'title="Во весь экран (F)"') + B('modal:session', ico('save') + '<span>Игра</span>', '', 'title="Сохранение, имена, справка"') });
  const t = totals(), p = placesOf(t);
  patch($('#side'), 'side', all(i => `<div data-r="p${i}" style="display:contents"></div>`), Object.fromEntries(S.players.map((x, i) => ['p' + i, `<div class="pc ${p[i] === 1 && t[i] > 0 ? 'lead' : ''}">${ball(i)}<div style="min-width:0"><b>${esc(x.name)}</b><small>${p[i]} место</small></div>${B(`adj:${i}:-1`, ico('minus'), '', `aria-label="Снять балл: ${esc(x.name)}"`)}<em>${t[i]}</em>${B(`adj:${i}:1`, ico('plus'), '', `aria-label="Добавить балл: ${esc(x.name)}"`)}</div>`])));
  drawPult();
  $('#mini').innerHTML = B('prev', ico('chevron-left'), '', 'aria-label="Назад"') + (canReveal() ? B('reveal', ico('eye'), '', 'aria-label="Показать или скрыть ответ"') : '') + (S.screen === 'contest' && S.cur === 'songs' && S.c.songs.phase === 'play' ? B('play', ico(['play', 'count'].includes(Music.live.st) ? 'square' : 'play'), 'gold', 'aria-label="Фрагмент"') : '') + B('next', ico('chevron-right'), '', 'aria-label="Дальше"') + B('big', ico('sliders-horizontal') + 'Пульт');
}
const canReveal = () => S.screen === 'contest' && S.c[S.cur].phase === 'play' && ['warmup', 'songs', 'truth', 'explain'].includes(S.cur);
const hint = (html, word = 'Подсказка') => `${B('peek', ico(UI.peek ? 'eye-off' : 'eye') + (UI.peek ? 'Спрятать' : word), 'sm')}${UI.peek ? `<span class="hint">${html}</span>` : ''}`;

function drawPult() {
  const scr = S.screen, c = S.cur && S.c[S.cur]; let nx = 'Дальше', wide = '', mid = '', timer = false;
  if (scr === 'hub') { const n = nextContest(); nx = n ? 'К конкурсу' : 'К финалу'; mid = `<p class="lab">${n ? `Дальше по программе: <b>${CONTESTS[CID[n]].title}</b>` : '<b>Все конкурсы сыграны</b>'}</p><div class="row">${CONTESTS.map((k, i) => B('open:' + k.id, `${i + 1}. ${k.title}`, k.id === n ? 'on sm' : 'sm')).join('')}${B('modal:session', ico('pencil') + 'Имена игроков', 'sm')}</div>`; }
  if (scr === 'rating') { nx = S.back ? 'Вернуться к игре' : nextContest() ? 'Следующий конкурс' : 'К финалу'; const n = nextContest(); mid = `<p class="lab">${S.back ? 'Зрители видят промежуточный рейтинг.' : n ? `Дальше: <b>${CONTESTS[CID[n]].title}</b>` : '<b>Впереди награждение</b>'}</p><div class="row">${B('modal:results', ico('pencil') + 'Исправить результаты')}${B('applause', ico('sparkles') + 'Аплодисменты')}</div>`; }
  if (scr === 'final') {
    const st = finalSteps(), k = Math.min(S.finalStep, st.length - 1), n = st[k + 1]; nx = n === undefined ? 'Готово' : n === 'table' ? 'Итоговая таблица' : n === 1 ? 'Объявить победителя' : `Объявить ${n}-е место`;
    mid = `<p class="lab">${totals().every(x => x === totals()[0]) ? '<b>У всех поровну: на первом месте окажется вся семья.</b>' : k === st.length - 1 ? '<b>Шоу завершено. Сохраните итоги на память.</b>' : 'Объявляйте места по одному, от третьего к первому.'}</p><div class="row">${B('png', ico('image') + 'Сохранить картинкой')}${B('csv', ico('table') + 'Сохранить таблицей')}${B('applause', ico('sparkles') + 'Аплодисменты')}</div>`;
  }
  if (scr === 'contest' && c.phase === 'intro') {
    nx = 'Начать конкурс'; mid = `<p class="lab">Прочитайте правила вслух и проверьте реквизит.</p>`;
    if (S.cur === 'songs') { const ok = SONGS.filter((_, i) => Music.status[i] === 'ok').length, un = SONGS.some((_, i) => Music.status[i] === 'checking'); mid += `<div class="row"><span class="st ${ok === SONGS.length ? 'ok' : 'warn'}">${ico(ok === SONGS.length ? 'check' : 'music')}${un ? 'Проверяю файлы…' : `Готово песен: ${ok} из ${SONGS.length}`}</span>${B('modal:music', ico('music') + 'Файлы песен')}${B('checkAll', 'Проверить снова')}</div>`; }
    if (S.cur === 'memory') mid += `<div class="row">${B('real', S.c.memory.real ? 'Показывать предметы на экране' : 'Будет поднос со своими предметами')}${S.c.memory.real ? '' : B('reset10', ico('shuffle') + 'Другой набор')}</div>`;
    if (S.cur === 'explain' || S.cur === 'snow') mid += `<p class="lab">Очередь: <b>${(S.cur === 'explain' ? S.c.explain.order : S.players.map((_, i) => i)).map(i => esc(name(i))).join(', ')}</b></p>`;
  }
  if (scr === 'contest' && c.phase === 'play') {
    timer = true; const last = 'i' in c && c.i === LEN[S.cur] - 1; if (last) nx = 'Завершить';
    if (S.cur === 'warmup') {
      const q = cq(), d = QUESTIONS[c.i]; wide = B('reveal', q.shown ? ico('eye-off') + 'Скрыть ответ' : ico('eye') + 'Показать ответ', q.shown ? 'wide' : 'gold wide');
      mid = `<div class="lab">${UI.sel != null ? `Отвечает <b>${esc(name(UI.sel))}</b>${B('right', ico('check') + 'Верно, +1', 'yes')}${B('wrong', ico('x') + 'Неверно', 'no')}` : q.win != null ? `Балл получает <b>${esc(name(q.win))}</b>${B('unwin', 'Снять балл', 'sm')}` : 'Кто первым поднял руку?'}${hint(esc(d.a))}</div><div class="pick">${all(i => who(i, 'sel', UI.sel === i || q.win === i, q.wrong.includes(i)))}</div>`;
    }
    if (S.cur === 'songs') {
      const [k, r] = cs(), s = SONGS[k], st = Music.live.st, busy = st === 'play' || st === 'count', has = !!Music.meta[k];
      wide = B('play', busy ? ico('square') + 'Остановить' : ico(r.n ? 'rotate-ccw' : 'play') + (r.n ? 'Ещё раз, 5 секунд' : 'Включить 5 секунд'), (r.shown ? '' : 'gold ') + 'wide', has ? '' : 'disabled') + B('reveal', r.shown ? ico('eye-off') + 'Скрыть ответ' : ico('eye') + 'Показать ответ', 'wide');
      mid = `<div class="lab">${has ? (Music.status[k] === 'err' ? '<span class="st err">Файл не читается</span>' : Music.status[k] === 'silent' ? '<span class="st warn">В отрывке тишина: сдвиньте начало</span>' : 'Можно слушать повторно') : `<span class="st err">Нет файла песни</span>${B('modal:music', 'Добавить', 'sm')}`}${hint(`${esc(s.artist)}, ${esc(s.title)}`)}</div><div class="duo"><span>Исполнитель</span><div class="pick">${all(i => who(i, 'song:a', r.a === i))}</div><span>Название</span><div class="pick">${all(i => who(i, 'song:t', r.t === i))}</div></div>`;
    }
    if (S.cur === 'truth') {
      const r = ct(), n = r.ans.filter(x => x != null).length, f = FACTS[c.i]; wide = B('reveal', r.shown ? ico('eye-off') + 'Скрыть ответ' : ico('eye') + (n === N ? 'Показать ответ' : `Показать ответ (${n} из ${N})`), (r.shown ? '' : n === N ? 'gold ' : '') + 'wide');
      mid = `<div class="lab">${n === N ? '<b>Все ответили</b>' : 'Отметьте, что показал каждый игрок'}${hint(f.a ? 'Правда' : 'Ложь')}</div><div class="vt">${all(i => `<div><label>${ball(i)}${esc(name(i))}</label>${B(`vote:${i}:1`, 'Да', r.ans[i] === true ? 'yes' : '', `aria-label="${esc(name(i))}: правда" aria-pressed="${r.ans[i] === true}"`)}${B(`vote:${i}:0`, 'Нет', r.ans[i] === false ? 'no' : '', `aria-label="${esc(name(i))}: ложь" aria-pressed="${r.ans[i] === false}"`)}</div>`)}</div>`;
    }
    const cnt = l => `<div class="lab">${l}</div><div class="cn">${all(i => `<div><label>${ball(i)}${esc(name(i))}</label>${B(`cnt:${i}:-1`, ico('minus'), '', `aria-label="Меньше: ${esc(name(i))}"`)}<em>${c.cnt[i]}</em>${B(`cnt:${i}:1`, ico('plus'), '', `aria-label="Больше: ${esc(name(i))}"`)}</div>`)}</div>`;
    if (S.cur === 'memory') { nx = c.step === 'show' ? 'Спрятать предметы' : c.step === 'write' ? 'Показать предметы' : 'Завершить'; mid = c.step === 'check' ? cnt('Сколько предметов верно записал каждый игрок?') : `<p class="lab"><b>${c.step === 'show' ? 'Предметы исчезнут сами, когда выйдет время.' : 'Игроки пишут. Подсказывать нельзя!'}</b></p>`; }
    if (S.cur === 'words') { nx = c.step === 'write' ? 'К проверке' : 'Завершить'; mid = c.step === 'check' ? `${cnt('Сколько верных слов у каждого? Максимум 10.')}<div class="row"><input type="text" id="wIn" maxlength="14" placeholder="Проверить спорное слово" aria-label="Проверить слово" autocomplete="off" style="max-width:270px">${B('word', 'Проверить')}<span id="wOut" class="lab" role="status"></span></div>` : `<p class="lab"><b>Игроки составляют слова из «${TREE_WORD}».</b> Спорные слова проверите на следующем шаге.</p>`; }
    if (S.cur === 'explain') {
      const r = ce(), w = c.order[c.i]; wide = B('reveal', r.shown ? ico('eye-off') + 'Скрыть слово' : ico('eye') + 'Открыть слово всем', 'wide');
      mid = `<div class="lab">Объясняет <b>${esc(name(w))}</b>${hint(`<b>${esc(WORDS[r.w])}</b>`, 'Показать слово игроку')}${r.shown ? '' : B('swap', ico('shuffle') + 'Другое слово', 'sm')}</div><div class="lab">${r.g != null ? `Угадывает <b>${esc(name(r.g))}</b>: обоим по баллу` : 'Кто угадал?'}</div><div class="pick">${all(i => who(i, 'guess', r.g === i, i === w))}</div>`;
    }
    if (S.cur === 'snow') {
      const done = c.cur >= N, r = c.r[c.cur], left = done ? 0 : r.filter(x => x === null).length; nx = done ? 'Завершить' : c.cur === N - 1 ? 'К итогам' : 'Следующий игрок';
      mid = done ? '<p class="lab"><b>Все бросили.</b> Проверьте броски и завершайте конкурс.</p>' : `<div class="lab">Бросает <b>${esc(name(c.cur))}</b>${left ? `осталось бросков: ${left}` : '<b>Пять бросков сделаны</b>'}</div><div class="row">${B('throw:1', ico('check') + 'Попадание', 'yes lg', left ? '' : 'disabled')}${B('throw:0', ico('x') + 'Мимо', 'no lg', left ? '' : 'disabled')}${B('modal:throws', ico('pencil') + 'Исправить броски')}</div>`;
    }
  }
  const isEnd = scr === 'final' && S.finalStep >= finalSteps().length - 1, first = scr === 'hub';
  const flow = wide + B('prev', ico('chevron-left') + '<span>Назад</span>', 'pv', first ? 'disabled' : 'aria-label="Назад"') + B('next', nx + ico('chevron-right'), (wide.includes('gold') ? '' : 'gold ') + 'nx', isEnd ? 'disabled' : '');
  const u = HIST.at(-1), T = S.timer;
  const tools = (timer ? `<div class="tmr">${B('tadd:-10', '−10', '', 'aria-label="Минус 10 секунд"')}<output id="tmOut">${mmss(Math.max(0, Math.ceil(T.run ? (T.end - Date.now()) / 1000 : T.left)))}</output>${B('tadd:10', '+10', '', 'aria-label="Плюс 10 секунд"')}${B('trst', ico('rotate-ccw'), '', 'aria-label="Сбросить таймер"')}</div>${B('tgl', T.run ? ico('square') + 'Остановить таймер' : ico('timer') + 'Запустить таймер', T.run ? 'on' : '')}` : '') +
    `<div class="two2">${B('undo', ico('undo-2') + 'Отменить', 'sm', u ? `title="Отменить: ${esc(u.label)}"` : 'disabled')}${scr === 'contest' ? B('skip', ico('skip-forward') + 'Пропустить', 'sm', 'title="Пропустить конкурс"') : B('big', ico('maximize') + 'Крупно', 'sm', 'title="Только сцена (H)"')}</div>` + (scr === 'contest' && timer ? '' : '');
  patch($('#pult'), 'pult' + scr + S.cur + c?.phase + (c?.step || ''), '<div class="flow" data-r="f"></div><div class="mid" data-r="m"></div><div class="tools" data-r="t"></div>', { f: flow, m: mid, t: tools });
}

/* ═════════ Регистрация ═════════ */
function drawSetup() {
  if (setupDrawn) return; setupDrawn = true; const had = S.players.some(p => p.name), snaps = lsGet('nys.snaps', []);
  $('#setup').innerHTML = `<div class="hero1"><h1>Новый год<b>2027</b></h1><p>Семейное шоу для восьми взрослых: семь конкурсов, честный счёт и один пьедестал.</p></div>
  <form novalidate><h2>Кто сегодня играет?</h2><div class="names">${all(i => `<label>${ball(i)}<input type="text" maxlength="16" value="${esc(name(i))}" placeholder="Игрок ${i + 1}" aria-label="Имя игрока ${i + 1}" autocomplete="off" enterkeyhint="${i < N - 1 ? 'next' : 'done'}"></label>`)}</div>
  <p class="err" role="alert"></p><div class="row"><button class="btn gold lg" type="submit">${ico('play')}Начать шоу</button>${B('modal:music', ico('music') + 'Песни', 'lg')}</div>
  <div class="row">${B('tv', ico('monitor') + 'Экран зрителей', 'sm')}${B('full', ico('maximize') + 'Во весь экран', 'sm')}${B('modal:sound', ico('volume-2') + 'Звук', 'sm')}${B('import', ico('upload') + 'Открыть копию', 'sm')}${snaps.length ? B('modal:session', ico('save') + 'Прошлые игры', 'sm') : ''}</div></form>`;
  const f = $('#setup form'), ins = $$('input', f);
  ins.forEach((x, i) => { x.oninput = () => { S.players[i].name = x.value.trim(); x.classList.remove('bad'); $('.err', f).textContent = ''; save(); }; x.onkeydown = e => { if (e.key === 'Enter' && i < N - 1) { e.preventDefault(); ins[i + 1].focus(); } }; });
  f.onsubmit = e => {
    e.preventDefault(); const nm = ins.map(x => x.value.trim().replace(/\s+/g, ' ')), low = nm.map(x => x.toLowerCase()), bad = nm.map((x, i) => !x || low.indexOf(low[i]) !== i || low.lastIndexOf(low[i]) !== i); ins.forEach((x, i) => x.classList.toggle('bad', bad[i]));
    if (bad.includes(true)) { const em = nm.filter(x => !x).length; $('.err', f).textContent = em ? `Впишите ещё ${em} ${plural(em, 'имя', 'имени', 'имён')}: в шоу играют восемь человек.` : 'Имена повторяются. Добавьте отличие, например «Саша Б.»'; ins[bad.indexOf(true)].focus(); return; }
    S.players = nm.map(n => ({ name: n })); S.screen = 'hub'; HIST = []; Sound.play('start'); awake(); snapshot('Начало шоу'); commit();
  };
  if (!had && innerWidth > 760) ins[0].focus();
}

/* ═════════ Окна ═════════ */
const DLG = {
  program: () => ['Программа вечера', `<ul class="plist">${CONTESTS.map((c, i) => { const k = S.c[c.id]; return `<li><i>${i + 1}</i><div>${c.title}<small>${k.done ? 'Сыграно' : k.skipped ? 'Пропущено' : k.phase === 'play' ? 'Идёт' : c.sub}</small></div><div class="row">${k.done || k.phase === 'play' ? B('again:' + c.id, ico('rotate-ccw') + 'Заново', 'sm') : ''}${B('open:' + c.id, k.done ? 'Открыть' : 'Начать', 'sm')}</div></li>`; }).join('')}</ul>`, B('hub', 'Показать программу зрителям') + B('final', ico('trophy') + 'К награждению')],
  sound: () => ['Звук и эффекты', `<label>Громкость эффектов<input type="range" min="0" max="1" step="0.05" value="${Sound.cfg.sfx}" data-vol="sfx"></label><label>Громкость песен<input type="range" min="0" max="1" step="0.05" value="${Sound.cfg.music}" data-vol="music"></label><div class="row">${B('mute', ico(Sound.cfg.mute ? 'volume-x' : 'volume-2') + (Sound.cfg.mute ? 'Включить звук' : 'Выключить весь звук'), Sound.cfg.mute ? 'gold' : '')}${B('fx', ico('sparkles') + (UI.fx ? 'Выключить снег и движение' : 'Включить снег и движение'))}</div><p class="mutd">Послушать эффекты:</p><div class="row">${[['correct', 'Верно'], ['wrong', 'Неверно'], ['tick', 'Отсчёт'], ['timeup', 'Время вышло'], ['start', 'Начало конкурса'], ['points', 'Баллы'], ['winner', 'Победитель'], ['applause', 'Аплодисменты']].map(x => B('test:' + x[0], x[1], 'sm')).join('')}</div><p class="mutd">Если картинка на телевизоре подтормаживает, выключите снег.</p>`, ''],
  music: () => ['Песни для конкурса', `<div class="drop" id="drop"><p>${BUILTIN.every(Boolean) ? 'Все восемь песен уже встроены. Здесь можно сдвинуть начало отрывка или заменить запись своим файлом MP3, WAV или M4A.' : 'Перетащите сюда сразу все файлы MP3, WAV или M4A.'} Файлы распознаются по имени или по номеру от 1 до 8 в начале имени.</p>${B('pickMany', ico('upload') + 'Выбрать файлы')}</div><ul class="mus">${SONGS.map((s, i) => `<li><div style="min-width:0"><b>${i + 1}. ${s.artist}</b>${s.title}<span data-ms="${i}" style="display:block"></span></div><div class="wave" data-mw="${i}"></div><div class="row" data-mb="${i}"></div></li>`).join('')}</ul>`, B('checkAll', ico('check') + 'Проверить все файлы') + B('close', 'Готово', 'gold'), 1000, drawMusic],
  results: () => ['Результаты', `<p class="mutd">Впишите нужный итог в последний столбец: разница запишется как поправка ведущего.</p><div style="overflow:auto"><table class="mx"><thead><tr><th>Участник</th>${CONTESTS.map(c => `<th>${c.title}</th>`).join('')}<th>Поправка</th><th>Итого</th></tr></thead><tbody>${ranked().map(r => `<tr><td><b>${ball(r.i)}${esc(r.name)}</b></td>${r.by.map(n => `<td>${n || '·'}</td>`).join('')}<td>${r.adj > 0 ? '+' : ''}${r.adj || '·'}</td><td><input type="number" step="1" min="-99" max="999" value="${r.score}" data-total="${r.i}" aria-label="Итог: ${esc(r.name)}"></td></tr>`).join('')}</tbody></table></div>`, B('undo', ico('undo-2') + 'Отменить') + B('csv', ico('table') + 'Таблица') + B('png', ico('image') + 'Картинка') + B('close', 'Готово', 'gold'), 1080],
  throws: () => ['Исправить броски', `<p class="mutd">Нажатие меняет бросок по кругу: попадание, мимо, не было.</p><ul class="plist">${all(i => `<li><i>${ball(i)}</i><div>${esc(name(i))}</div><div class="row">${S.c.snow.r[i].map((x, k) => B(`fixt:${i}:${k}`, x === 1 ? ico('check') : x === 0 ? ico('x') : '·', 'sm ' + (x === 1 ? 'yes' : x === 0 ? 'no' : ''), `aria-label="Бросок ${k + 1}"`)).join('')}</div></li>`)}</ul>`, B('close', 'Готово', 'gold')],
  session: () => { const sn = lsGet('nys.snaps', []), on = S.screen !== 'setup'; return ['Игра', `${on ? `<h3>Имена игроков</h3><div class="names">${all(i => `<label>${ball(i)}<input type="text" maxlength="16" value="${esc(name(i))}" data-name="${i}" aria-label="Имя игрока ${i + 1}"></label>`)}</div>` : ''}<h3>Резервная копия</h3><p class="mutd">Игра сохраняется в этом браузере после каждого действия. Файл пригодится, чтобы продолжить на другом устройстве.</p><div class="row">${on ? B('export', ico('download') + 'Скачать игру') + B('exportAll', ico('music') + 'Скачать вместе с песнями') : ''}${B('import', ico('upload') + 'Открыть копию')}</div>${sn.length ? `<h3>Автоматические копии</h3><ul class="plist">${sn.map((s, i) => `<li><i></i><div>${esc(s.why)}<small>${new Date(s.t).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</small></div>${B('snap:' + i, 'Вернуться', 'sm')}</li>`).join('')}</ul>` : ''}${on ? `<h3>Клавиши</h3><div class="keys"><kbd>→ ←</kbd><span>Дальше и назад</span><kbd>Пробел</kbd><span>Таймер, а в песнях: фрагмент</span><kbd>J (О)</kbd><span>Показать или скрыть ответ</span><kbd>1 – 8</kbd><span>Выбрать отвечающего в разминке</span><kbd>Enter</kbd><span>Ответ верный</span><kbd>Backspace</kbd><span>Ответ неверный</span><kbd>Ctrl + Z</kbd><span>Отменить действие</span><kbd>R (К)</kbd><span>Рейтинг</span><kbd>H (Р)</kbd><span>Крупная сцена без пульта</span><kbd>F (А)</kbd><span>Во весь экран</span></div>` : ''}`, on ? B('big', ico('maximize') + 'Крупная сцена') + B('newGame', ico('rotate-ccw') + 'Новая игра', 'no') + B('close', 'Готово', 'gold') : B('close', 'Готово', 'gold')]; }
};
function openModal(n) {
  const [title, body, foot, w, after] = DLG[n](), m = $('#modal'), keep = UI.modal === n ? $('.dlg>div', m)?.scrollTop : 0; if (!UI.modal) UI.ret = document.activeElement?.dataset?.a; UI.modal = n;
  m.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="${title}" ${w ? `style="--dw:${w}px"` : ''}><header><h2>${title}</h2>${B('close', ico('x'), '', 'aria-label="Закрыть"')}</header><div>${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`; m.classList.add('open'); after?.(); $('.dlg>div', m).scrollTop = keep || 0; if (!keep) $('header .btn', m).focus({ preventScroll: true });
}
function closeModal() { if (UI.modal === 'music' && Music.src && S.screen !== 'contest') Music.stop(); if (asker) { const r = asker; asker = null; r(false); } UI.modal = null; $('#modal').classList.remove('open'); $('#modal').innerHTML = ''; if (UI.ret) { const e = document.querySelector(`[data-a="${CSS.escape(UI.ret)}"]`); e?.focus({ preventScroll: true }); } }
function ask(title, text, yes) { const m = $('#modal'); return new Promise(r => { asker = null; asker = r; UI.modal = 'ask'; m.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-label="${esc(title)}" style="--dw:460px"><header><h2>${esc(title)}</h2></header><div><p>${esc(text)}</p></div><footer>${B('confirm:0', 'Не надо')}${B('confirm:1', yes, 'gold')}</footer></div>`; m.classList.add('open'); $('footer .gold', m).focus(); }); }

const ST = { none: ['warn', 'Файл не добавлен'], stored: ['', 'Файл есть, проверка ещё впереди'], checking: ['warn', 'Проверяю…'], ok: ['ok', 'Проверено, играет'], silent: ['warn', 'В этом отрывке тишина'], err: ['err', 'Файл повреждён, замените'] };
function drawMusic() {
  if (UI.modal !== 'music') return;
  SONGS.forEach((_, i) => {
    const m = Music.meta[i], s = ST[Music.status[i] || 'none'], a = $(`[data-ms="${i}"]`), w = $(`[data-mw="${i}"]`), b = $(`[data-mb="${i}"]`);
    a.innerHTML = `<span class="st ${s[0]}">${s[0] === 'ok' ? ico('check') : s[0] === 'err' ? ico('x') : ''}${s[1]}</span>${m ? `<small title="${esc(m.name)}">${esc(m.name)}, ${mmss(m.dur)}, ${(m.size / 1048576).toFixed(1)} МБ</small>` : ''}`;
    if (!m) w.innerHTML = ''; else { if (!$('canvas', w)) { w.innerHTML = `<canvas aria-hidden="true"></canvas><label>Начало, сек.<input type="number" min="0" step="0.5" data-start="${i}"><span></span></label>`; bindWave($('canvas', w), i); } const inp = $('input', w); inp.max = Math.max(0, m.dur - CLIP); if (document.activeElement !== inp) inp.value = m.start; $('span', w).textContent = `звучит ${mmss(m.start)}–${mmss(Math.min(m.dur, m.start + CLIP))}`; paintWave($('canvas', w), m); }
    b.innerHTML = m ? B('tryClip:' + i, ico('play') + '5 сек', 'sm') + B('pickSong:' + i, 'Заменить', 'sm') + (m.builtin ? '' : B('delSong:' + i, ico('trash'), 'sm', 'aria-label="Удалить файл"')) : B('pickSong:' + i, ico('upload') + 'Файл', 'sm');
  });
}
function paintWave(c, m, s = m.start) { const w = c.clientWidth * 2, h = 84; if (!w) return; c.width = w; c.height = h; const g = c.getContext('2d'), n = m.peaks.length, a = s / m.dur * w, z = Math.max(4, CLIP / m.dur * w); g.fillStyle = 'rgba(219,165,68,.4)'; g.fillRect(a, 0, z, h); m.peaks.forEach((p, i) => { const x = i / n * w, t = Math.max(2, p * h * .9); g.fillStyle = x >= a - 2 && x <= a + z ? '#f5d998' : 'rgba(251,241,218,.4)'; g.fillRect(x, (h - t) / 2, Math.max(1, w / n - 1.5), t); }); }
function bindWave(c, i) { const at = e => { const r = c.getBoundingClientRect(), m = Music.meta[i]; return clamp((e.clientX - r.left) / r.width * m.dur - CLIP / 2, 0, Math.max(0, m.dur - CLIP)); }; let on = false; c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); paintWave(c, Music.meta[i], at(e)); }; c.onpointermove = e => on && paintWave(c, Music.meta[i], at(e)); c.onpointerup = async e => { if (!on) return; on = false; await Music.setStart(i, at(e)); Music.check(i); }; c.onpointercancel = () => { on = false; paintWave(c, Music.meta[i]); }; }

async function importMany(files) {
  const left = new Set(SONGS.keys()), plan = [], rest = [];
  const score = (n, s) => s.keys.reduce((a, k) => a + (n.includes(k) ? 1 + (k.length > 4 ? 1 : 0) : 0), 0);
  const cand = files.flatMap(f => SONGS.map((s, i) => ({ f, i, v: score(f.name.toLowerCase().replace(/_/g, ' '), s) }))).filter(x => x.v > 0).sort((a, b) => b.v - a.v), used = new Set();
  for (const x of cand) if (!used.has(x.f) && left.has(x.i)) { used.add(x.f); left.delete(x.i); plan.push(x); }
  for (const f of files) if (!used.has(f)) { const m = f.name.match(/^0?([1-8])(?!\d)/); if (m && left.has(m[1] - 1)) { left.delete(m[1] - 1); plan.push({ f, i: m[1] - 1 }); } else rest.push(f.name); }
  const errs = []; for (const p of plan) try { await Music.import(p.i, p.f); } catch (e) { errs.push(`${p.f.name}: ${why(e)}`); }
  toast(errs.length ? errs[0] : rest.length ? `Не удалось узнать: ${rest[0]}${rest.length > 1 ? ` и ещё ${rest.length - 1}` : ''}. Добавьте кнопкой «Файл» у нужной песни` : `Добавлено песен: ${plan.length}`);
}
const why = e => e?.name === 'QuotaExceededError' ? 'в браузере не хватает места' : e.message;

/* ═════════ Запуск ═════════ */
function bootTV() {
  document.title = 'Экран зрителей · Новый год 2027'; $('#app').classList.add('tv'); $('#tvbar').innerHTML = B('full', ico('maximize') + 'Во весь экран', 'gold'); let got = 0;
  STAGE.render({ kind: 'poster', key: 'poster', b: {}, players: [], timer: { left: 0, dur: 0 } });
  const on = d => { if (d?.nys === 'view' && d.v) { got = Date.now(); if (d.v.b?.cover && !/^data:image\//.test(d.v.b.cover)) d.v.b.cover = null; STAGE.render(d.v); } if (d?.nys === 'lv') STAGE.lv = d.l; };
  addEventListener('message', e => on(e.data)); let bc; try { bc = new BroadcastChannel('nys'); bc.onmessage = e => on(e.data); } catch { /* остаётся opener */ }
  const hi = () => { const m = { nys: 'hello', need: !got }; let ok; try { if (window.opener && !window.opener.closed) { window.opener.postMessage(m, '*'); ok = true; } } catch { /* пульт закрыт */ } if (!ok) bc?.postMessage(m); };
  hi(); setInterval(hi, 1200); let t; const w = () => { $('#tvbar').classList.remove('hide'); clearTimeout(t); t = setTimeout(() => $('#tvbar').classList.add('hide'), 2500); }; addEventListener('pointermove', w); addEventListener('pointerdown', w); w(); addEventListener('dblclick', fullscreen); addEventListener('keydown', e => e.code === 'KeyF' && fullscreen()); awake(); document.addEventListener('visibilitychange', awake);
}
async function bootHost() {
  try { const s = lsGet(KEY, null); S = s ? sanitize(s) : fresh(); if (s) HIST = lsGet('nys.hist', []).filter(h => typeof h?.s === 'string'); } catch { S = fresh(); }
  Link.init(); Music.onchange = () => { drawMusic(); if (S.screen === 'contest' && S.cur === 'songs') render(); }; Music.onlive = () => { if (S.screen === 'contest' && S.cur === 'songs') render(); };
  render(); if (S.screen !== 'setup') toast('Игра продолжается с того же места'); await Music.load(); if (DB.mem) toast('Браузер не хранит файлы между запусками: песни придётся добавить заново после закрытия');
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* необязательно */ }
  setInterval(pulse, 100); let n = 0; (function lv() { requestAnimationFrame(lv); if (S.screen !== 'contest' || S.cur !== 'songs') { STAGE.lv = null; return; } const l = Music.live.st === 'play' ? Music.levels() : null; if (l || STAGE.lv) { STAGE.lv = l; if (UI.tv && (++n % 2 || !l)) Link.send({ nys: 'lv', l }); } })();
  $('#fSong').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await Music.import(fileFor, f); toast('Песня добавлена и проверена'); } catch (x) { toast(`${f.name}: ${why(x)}`); } };
  $('#fMany').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) importMany(f); }; $('#fGame').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importGame(f); };
  addEventListener('dragover', e => { e.preventDefault(); $('#drop')?.classList.add('over'); }); addEventListener('dragleave', () => $('#drop')?.classList.remove('over')); addEventListener('drop', e => { e.preventDefault(); $('#drop')?.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length && UI.modal === 'music') importMany(f); });
  document.addEventListener('input', e => { const v = e.target.dataset.vol; if (v) { Sound.cfg[v] = +e.target.value; Sound.init(); Sound.apply(); } });
  document.addEventListener('change', e => {
    const d = e.target.dataset; if (d.vol === 'sfx') Sound.play('correct'); if (d.start !== undefined) Music.setStart(+d.start, +e.target.value).then(() => { e.target.value = Music.meta[d.start].start; Music.check(+d.start); });
    if (d.total !== undefined) { const i = +d.total, w = Math.round(+e.target.value); if (Number.isFinite(w) && e.target.value !== '') { const dlt = clamp(w, -99, 999) - totals()[i]; if (dlt) act(`итог, ${name(i)}`, () => S.adj[i] += dlt); } openModal('results'); }
    if (d.name !== undefined) { const v = e.target.value.trim(), i = +d.name; if (!v || S.players.some((p, k) => k !== i && p.name.toLowerCase() === v.toLowerCase())) { e.target.value = name(i); toast('Имя пустое или уже занято'); } else act('имя игрока', () => S.players[i].name = v); }
  });
  const K = { ArrowRight: 'next', PageDown: 'next', ArrowLeft: 'prev', PageUp: 'prev', KeyJ: 'reveal', KeyR: 'rating', KeyH: 'big', KeyF: 'full' };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && UI.modal) return asker ? A.confirm('0') : closeModal();
    if (e.key === 'Tab' && UI.modal) { const f = $$('button:not(:disabled),input', $('#modal')); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    if (e.target.id === 'wIn' && e.key === 'Enter') return addWord();
    if (UI.modal || S.screen === 'setup' || /INPUT|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); return undo(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
    const play = S.screen === 'contest' && S.c[S.cur].phase === 'play';
    if (K[e.code]) { e.preventDefault(); return A[K[e.code]](); }
    if (e.code === 'Space') { e.preventDefault(); if (e.repeat || !play) return; return S.cur === 'songs' ? playSong() : timerToggle(); }
    if (play && S.cur === 'warmup') { if (/^[1-8]$/.test(e.key)) return A.sel(e.key - 1); if (UI.sel != null && e.key === 'Enter') { e.preventDefault(); return A.right(); } if (UI.sel != null && e.key === 'Backspace') { e.preventDefault(); return A.wrong(); } }
  });
  addEventListener('resize', () => { render(); if (UI.modal === 'music') drawMusic(); }); addEventListener('pointermove', () => UI.big && wakeMini()); addEventListener('pointerdown', () => { Sound.init(); if (UI.big) wakeMini(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else awake(); }); addEventListener('pagehide', save); awake();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) { if (e.target.id === 'modal' && !asker) closeModal(); return; } const [n, ...a] = b.dataset.a.split(':'); A[n](...a); if (UI.modal && ['undo', 'fixt'].includes(n)) openModal(UI.modal); if (b.isConnected && e.detail) b.blur(); });
for (const [v, k] of [['--bg', 'stage'], ['--bgp', 'stagep']]) document.documentElement.style.setProperty(v, `url("${ASSETS[k]}")`);
STAGE = new Stage($('#stage'));
if (location.protocol === 'https:' && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
location.hash === '#tv' ? bootTV() : bootHost();
$('#boot').remove();
