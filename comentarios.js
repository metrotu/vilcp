// Comment tool. Notes stay in this browser until the person sends them by WhatsApp, email or copy.
(() => {
  const KEY = 'maqueta-comentarios';
  const CAPS = { oscuras: 'A oscuras', hilo: 'El hilo', punta: 'Punta seca', horizonte: 'Horizonte', obras: 'Mis obras', sobre: 'Sobre mí', contacto: 'Contacto', is0: 'A oscuras', is1: 'El hilo', is2: 'Punta seca', is3: 'Horizonte' };
  let data = { notes: [] }, picking = false, draft = null, open = false, shared = false;
  const load = () => { try { data = { notes: [], ...JSON.parse(localStorage.getItem(KEY)) }; } catch {} };
  const save = () => { if (shared) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

  // A link with #notas= shows someone's notes on the page, without touching the notes saved here.
  load();
  const m = location.hash.match(/^#notas=([\w-]+)$/);
  if (m) try {
    data = { notes: dec(m[1]).map(([at, x, y, where, text]) => ({ at: at && String(at), x: +x, y: +y, where: String(where), text: String(text) })) };
    shared = open = true;
  } catch {}

  const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
  document.body.append(host);
  const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k.startsWith('on') ? e.addEventListener(k.slice(2), props[k]) : k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]); e.append(...kids); return e; };
  root.append(h('style', { textContent: `
:host{all:initial;position:absolute}*{box-sizing:border-box}
.pins{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden}
.pin{position:absolute;width:32px;height:32px;min-height:0;padding:0;margin:-16px;border-radius:50%;border:2px solid #fff;background:#1456B8;color:#fff;font:700 15px/1 system-ui,sans-serif;pointer-events:auto;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.5)}
.pin.new{background:#fff;border-color:#1456B8}
.ui{position:fixed;right:16px;bottom:16px;left:16px;z-index:9999;display:flex;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:none;font:400 16px/1.45 system-ui,sans-serif;color:#1a1a1a}
.ui>*{pointer-events:auto}.ui.top{top:24px;bottom:auto;align-items:center}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;background:#fff;padding:8px;border-radius:14px;box-shadow:0 2px 16px rgba(0,0,0,.4)}
.bar span{padding:0 8px}
button{font:600 16px/1.2 system-ui,sans-serif;min-height:44px;padding:0 16px;border-radius:9px;border:1px solid #9aa3ad;background:#fff;color:#1a1a1a;cursor:pointer}
button.main{background:#1456B8;border-color:#1456B8;color:#fff}button.wa{background:#0B6E4F;border-color:#0B6E4F;color:#fff}
button:focus-visible,textarea:focus-visible{outline:3px solid #F2A900;outline-offset:2px}
.card{background:#fff;border-radius:14px;box-shadow:0 2px 20px rgba(0,0,0,.45);padding:18px;width:min(400px,100%);max-height:calc(100vh - 110px);max-height:calc(100dvh - 110px);overflow:auto;scrollbar-width:thin;scrollbar-color:#6b7580 transparent}
h2{font:700 19px/1.3 system-ui,sans-serif;margin:0 0 6px}p{margin:0 0 12px}.w{color:#4b5560;font-size:14px}
textarea{width:100%;min-height:96px;padding:10px;font:400 16px/1.4 system-ui,sans-serif;border:1px solid #6b7580;border-radius:9px;margin-bottom:10px;resize:vertical;color:#1a1a1a;background:#fff}
.row{display:flex;flex-wrap:wrap;gap:8px}ol{margin:0 0 14px;padding:0;list-style:none}li{padding:12px 0;border-top:1px solid #d5dae0;overflow-wrap:anywhere}li button{min-height:44px;padding:0 10px;border:0;color:#1456B8;background:none}li .row{margin-left:-10px}@media(max-width:999px){.ui{left:0;right:0;bottom:0;align-items:stretch}.ui .card{margin:0 12px;width:auto}.bar{flex-wrap:nowrap;border-radius:0;padding:6px 12px calc(6px + env(safe-area-inset-bottom));gap:8px;box-shadow:0 -1px 8px rgba(0,0,0,.35)}.bar span{flex:1;padding:0;font-size:min(14px,3.5vw);line-height:1.25}.bar button{padding:0 min(12px,3vw);font-size:min(15px,4vw);white-space:nowrap}.ui.top{top:20px;bottom:auto;align-items:center}}` }));
  // On phones and tablets the bar has its own strip at the bottom, so the doors and chapter names stay clear of it.
  document.head.append(h('style', { textContent: '@media(max-width:999px){.ch{--extra:58px}body{padding-bottom:56px}}' }));
  const pins = h('div', { className: 'pins' }), ui = h('div', { className: 'ui' });
  root.append(pins, ui);

  // A place is kept as "chapter:child.child" plus a fraction of that element, so pins hold on any screen size.
  const anchorOf = (el) => el.closest('[data-cap], section[id]');
  const locate = (el) => { const a = anchorOf(el); let e = el, p = []; const top = a || document.getElementById('app') || document.body;
    while (e !== top && e.parentElement) { p.unshift([...e.parentElement.children].indexOf(e)); e = e.parentElement; }
    return (a ? a.dataset.cap || a.id : '') + ':' + p.join('.'); };
  const find = (at) => { const [k, p] = at.split(':'); if (!/^\w*$/.test(k)) return null;
    let e = k ? document.querySelector(`[data-cap="${k}"], section[id="${k}"]`) : document.getElementById('app') || document.body;
    for (const i of p ? p.split('.') : []) e = e?.children[+i]; return e; };
  const describe = (el) => { const a = anchorOf(el), f = el.closest('figure'), alt = el.localName === 'img' && el.alt, b = el.closest('button') || el, door = b.matches('.door, .ag-d') && 'Puerta ' + b.querySelector('.t').textContent;
    const txt = door || (!f && !alt && b.children.length < 4 && b.textContent.trim().replace(/\s+/g, ' '));
    return [a && CAPS[a.dataset.cap || a.id], f?.querySelector('strong')?.textContent || alt || (txt && (txt.length > 50 ? txt.slice(0, 50) + '…' : txt))].filter(Boolean).join(', ') || 'Página'; };
  const show = (n) => {
    const room = n.at.match(/^is(\d)/); if (room && !document.querySelector(`[data-cap="is${room[1]}"]`)) document.querySelectorAll('.door')[room[1]]?.click();
    open = false; render(); setTimeout(() => target(n)?.scrollIntoView({ block: 'center' }), 120);
  };

  // After a redesign the saved path may lead elsewhere, so the element's name decides and the path is the fallback.
  const named = (where) => [...document.querySelectorAll('#app figure img, #app h1, #app h2, #app p, #app a, #app button, #app img')].find((e) => !e.closest('dialog') && describe(e) === where);
  const target = (n) => { const e = find(n.at); return e && describe(e) === n.where ? e : named(n.where) || e; };

  let marks = [];
  function drawPins() {
    pins.replaceChildren(); marks = [];
    const add = (n, el) => { marks.push([n, el]); pins.append(el); };
    data.notes.forEach((n) => n.at && add(n, h('button', { className: 'pin', textContent: data.notes.indexOf(n) + 1, 'aria-label': 'Comentario ' + (data.notes.indexOf(n) + 1), onclick: () => { if (shared) { open = true; render(); } else edit(n); } })));
    if (draft?.at && !data.notes.includes(draft.note)) add(draft, h('span', { className: 'pin new' }));
    place();
  }
  function place() { for (const [n, el] of marks) { const r = target(n)?.getBoundingClientRect(); el.style.display = r && r.width ? '' : 'none'; if (r) { el.style.left = r.left + r.width * n.x + 'px'; el.style.top = r.top + r.height * n.y + 'px'; } } }
  addEventListener('scroll', () => requestAnimationFrame(place), { passive: true, capture: true });
  addEventListener('resize', place); setInterval(place, 400);

  const edit = (note) => { draft = { ...note, note }; picking = false; render(); };
  document.addEventListener('click', (e) => {
    if (!picking || e.composedPath().includes(host)) return;
    e.preventDefault(); e.stopPropagation();
    const el = document.elementFromPoint(e.clientX, e.clientY) || document.body, r = el.getBoundingClientRect();
    picking = false; document.documentElement.style.cursor = '';
    edit({ at: locate(el), x: +((e.clientX - r.left) / r.width).toFixed(3), y: +((e.clientY - r.top) / r.height).toFixed(3), where: describe(el), text: '' });
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (picking || draft)) { picking = false; draft = null; render(); } });

  // The larger view is a dialog, and only what is inside it can be used, so the tool moves in while it is open.
  const big = document.querySelector('dialog');
  if (big) new MutationObserver(() => { (big.open ? big : document.body).append(host); picking = false; render(); }).observe(big, { attributes: true, attributeFilter: ['open'] });
  // Opened from Mis obras, the work may belong to another chapter than the open one. That chapter opens first, so that the pin stands on the work, or on the door that shows it.
  function noteBig() {
    const g = big.className.match(/\bg(\d)/)[1], where = [CAPS['is' + g], big.querySelector('strong').textContent].join(', '), door = document.querySelectorAll('.door')[g];
    const pin = () => { const el = named(where) || door, r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' }); edit({ at: locate(el), x: .5, y: .5, where, text: '' }); };
    big.close(); document.body.append(host);
    if (document.querySelector(`[data-cap="is${g}"]`)) pin(); else setTimeout(() => { door.click(); setTimeout(pin, 250); }, 250);
  }

  function message() {
    const out = ['*Comentarios sobre la maqueta*', '', ...data.notes.map((n, i) => `${i + 1}. ${n.where ? '[' + n.where + '] ' : ''}${n.text}`)];
    const url = location.href.split('#')[0] + '#notas=' + enc(data.notes.filter((n) => n.at).map((n) => [n.at, n.x, n.y, n.where, n.text]));
    if (data.notes.some((n) => n.at) && url.length < 3000) out.push('', 'Ver en la página: ' + url);
    return out.join('\n');
  }
  async function copy(e) { const b = e.currentTarget, t = message();
    try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', { value: t }); root.append(a); a.select(); document.execCommand('copy'); a.remove(); }
    b.textContent = 'Copiado'; }

  function render() {
    document.documentElement.style.cursor = picking ? 'crosshair' : '';
    ui.replaceChildren(); const n = data.notes.length;
    ui.classList.toggle('top', host.parentNode === big);
    if (host.parentNode === big) { pins.replaceChildren(); marks = []; if (!shared) ui.append(h('button', { className: 'main', textContent: 'Comentar', onclick: noteBig })); return; }
    if (draft) {
      const t = h('textarea', { value: draft.text, 'aria-label': 'Tu comentario', placeholder: 'Por ejemplo: esta foto más grande' });
      const old = data.notes.includes(draft.note);
      ui.append(h('div', { className: 'card' }, h('h2', { textContent: '¿Qué cambiarías?' }), h('p', { className: 'w', textContent: draft.where || 'Comentario general' }), t,
        h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Guardar', onclick: () => { const text = t.value.trim(); if (!text) return t.focus(); if (old) draft.note.text = text; else { const { note, ...d } = draft; data.notes.push({ ...d, text }); } save(); draft = null; open = false; render(); } }),
          h('button', { textContent: 'Cancelar', onclick: () => { draft = null; render(); } }))));
      drawPins(); t.focus({ preventScroll: true }); return;
    }
    if (open) {
      const send = h('div', { className: 'row' },
        h('button', { className: 'wa', textContent: 'Enviar por WhatsApp', onclick: () => window.open('https://wa.me/?text=' + encodeURIComponent(message()), '_blank', 'noopener') }),
        h('button', { textContent: 'Enviar por correo', onclick: () => { location.href = 'mailto:?subject=' + encodeURIComponent('Comentarios sobre la maqueta') + '&body=' + encodeURIComponent(message().replace(/\*/g, '').replace(/\n/g, '\r\n')); } }),
        h('button', { textContent: 'Copiar todo', onclick: copy }));
      ui.append(h('div', { className: 'card' }, h('h2', { textContent: shared ? 'Comentarios recibidos' : 'Tus comentarios' }),
        h('p', { className: 'w', textContent: shared ? 'Los números muestran dónde va cada comentario.' : n ? 'Están guardados solo en este dispositivo. Envíalos cuando termines.' : 'Pulsa Comentar y toca lo que quieras cambiar, o añade un comentario general. Las imágenes y los títulos son provisionales. Tres obras esperan tu autorización y todavía no aparecen.' }),
        h('ol', {}, ...data.notes.map((c, i) => h('li', {}, h('div', { className: 'w', textContent: `${i + 1}. ${c.where || 'En general'}` }), h('div', { textContent: c.text }),
          h('div', { className: 'row' }, ...(c.at ? [h('button', { textContent: 'Ver', onclick: () => show(c) })] : []), ...(shared ? [] : [h('button', { textContent: 'Editar', onclick: () => edit(c) }), h('button', { textContent: 'Borrar', onclick: () => { data.notes.splice(i, 1); save(); render(); } })]))))),
        ...(shared ? [] : [h('div', { className: 'row', style: 'margin-bottom:12px' }, h('button', { textContent: 'Añadir comentario general', onclick: () => edit({ where: '', text: '' }) })), ...(n ? [send] : [])])));
    }
    const bar = h('div', { className: 'bar' });
    if (picking) bar.append(h('span', { textContent: 'Toca lo que quieras cambiar' }), h('button', { textContent: 'Salir', onclick: () => { picking = false; render(); } }));
    else {
      if (!shared && !n && !open) bar.append(h('span', { textContent: 'Maqueta: dinos qué cambiarías' }));
      if (!shared) bar.append(h('button', { className: 'main', textContent: 'Comentar', onclick: () => { picking = true; open = false; render(); } }));
      bar.append(h('button', { textContent: open ? 'Cerrar' : n ? (shared ? `Comentarios (${n})` : `Ver y enviar (${n})`) : 'Mis comentarios', 'aria-expanded': String(open), onclick: () => { open = !open; render(); } }));
    }
    ui.append(bar); drawPins();
  }
  addEventListener('pageshow', (e) => { if (e.persisted && !shared) { load(); render(); } });
  addEventListener('hashchange', () => { if (/^#notas=/.test(location.hash)) location.reload(); });
  render();
})();
