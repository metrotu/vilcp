// Small runtime for the mockup pages: {{ path }} values, sc-for, sc-if, ref and on* handlers.
const read = (path, scope) => path.trim().split('.').reduce((v, k) => (v == null ? v : v[k]), scope);
const HOLE = /\{\{\s*([\w.]+)\s*\}\}/g, ONE = /^\s*\{\{\s*([\w.]+)\s*\}\}\s*$/;

class DCLogic {
  setState(patch) { this.state = { ...this.state, ...patch }; this.draw?.(); }
}

// Creates the live copy of a template node. Returns { nodes, update(scope), drop() }.
function make(t, scope) {
  if (t.nodeType === 3) {
    const n = document.createTextNode(''), src = t.data, live = src.includes('{{');
    const update = (s) => { const v = live ? src.replace(HOLE, (_, p) => read(p, s) ?? '') : src; if (n.data !== v) n.data = v; };
    update(scope); return { nodes: [n], update, drop() {} };
  }
  if (t.nodeType !== 1) return { nodes: [], update() {}, drop() {} };
  if (t.localName === 'sc-for' || t.localName === 'sc-if') return block(t, scope);
  const el = t.cloneNode(false), jobs = [];
  let now = scope, ref;
  for (const { name, value } of [...t.attributes]) {
    if (!value.includes('{{')) continue;
    el.removeAttribute(name);
    const one = value.match(ONE);
    if (name === 'ref') { ref = read(one[1], scope); ref.current = el; }
    else if (name.startsWith('on')) el.addEventListener(name.slice(2), (e) => read(one[1], now)(e), name === 'onscroll' ? { passive: true } : undefined);
    else { let old; jobs.push((s) => { const v = value.replace(HOLE, (_, p) => read(p, s) ?? ''); if (v !== old) el.setAttribute(name, old = v); }); }
  }
  const kids = [...t.childNodes].map((c) => make(c, scope));
  kids.forEach((k) => el.append(...k.nodes));
  const update = (s) => { now = s; jobs.forEach((j) => j(s)); kids.forEach((k) => k.update(s)); };
  jobs.forEach((j) => j(scope));
  return { nodes: [el], update, drop() { if (ref) ref.current = null; kids.forEach((k) => k.drop()); } };
}

function block(t, scope) {
  const end = document.createComment(''), loop = t.localName === 'sc-for';
  const path = t.getAttribute(loop ? 'list' : 'value').match(ONE)[1], as = t.getAttribute('as');
  const scopes = (s) => (loop ? read(path, s).map((v) => ({ ...s, [as]: v })) : read(path, s) ? [s] : []);
  const build = (s) => [...t.childNodes].map((c) => make(c, s));
  let rows = scopes(scope).map(build);
  const tag = () => { if (!loop) rows.flat().flatMap((k) => k.nodes).forEach((n) => n.dataset && (n.dataset.cap = path)); };
  tag();
  return {
    get nodes() { return [...rows.flat().flatMap((k) => k.nodes), end]; },
    update(s) {
      const list = scopes(s);
      if (list.length === rows.length) return rows.forEach((r, i) => r.forEach((k) => k.update(list[i])));
      rows.flat().forEach((k) => { k.drop(); k.nodes.forEach((n) => n.remove()); });
      rows = list.map(build); tag();
      end.before(...rows.flat().flatMap((k) => k.nodes));
    },
    drop() { rows.flat().forEach((k) => k.drop()); },
  };
}

function mount(Component) {
  const c = new Component(), kids = [...document.getElementById('tpl').content.childNodes].map((n) => make(n, c.renderVals()));
  document.getElementById('app').append(...kids.flatMap((k) => k.nodes));
  c.draw = () => { const s = c.renderVals(); kids.forEach((k) => k.update(s)); c.componentDidUpdate?.(); };
  c.componentDidMount?.();
  // The browser looked for #capítulo before the page existed.
  if (/^#[a-z]+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
}
