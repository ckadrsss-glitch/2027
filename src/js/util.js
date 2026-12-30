'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${UI_ICONS[n] || ''}</svg>`;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
const pts = n => `${n} ${plural(n, 'балл', 'балла', 'баллов')}`;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Обновляет только те области [data-r], чей HTML изменился: остальные не мигают и не теряют фокус */
function patch(root, key, skeleton, regions, onSwap) {
  if (root._key !== key) {
    root._key = key; root._cache = {};
    onSwap ? onSwap(skeleton) : (root.innerHTML = skeleton);
  }
  const scope = root._scope || root;
  for (const [n, html] of Object.entries(regions)) {
    if (root._cache[n] === html) continue;
    const el = $(`[data-r="${n}"]`, scope);
    if (el) { el.innerHTML = html; root._cache[n] = html; }
  }
}
function download(name, blob) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
