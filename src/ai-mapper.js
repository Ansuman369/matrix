/* MATRIX · Build with AI
   Upload or paste a requirements brief → the ai-map Edge Function plans the products →
   this file checks every card and cable against the library rules, shows a preview,
   and adds the products to the Mapper. */
import { supabase } from './supabase.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TEXT_EXT = /\.(txt|md|csv|tsv|json)$/i;
const SHEET_EXT = /\.(xlsx|xls|ods)$/i;
const BIN_TYPES = /^(application\/pdf|image\/(png|jpeg|webp|gif))$/;
const MAX_FILE = 8 * 1024 * 1024;
const MAX_TEXT = 60000;

let API = null;          // functions and state from app.js
let pending = null;      // { file: {name,type,data} | null, sheetText: '' }
let plan = null;         // built preview
let timer = null;

export function initAiMapper(api) {
  API = api;
  const root = document.createElement('div');
  root.id = 'ai';
  root.hidden = true;
  document.body.appendChild(root);
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.hidden) close(); });
}

export function openAiMapper() {
  pending = { file: null, sheetText: '', fileName: '' };
  plan = null;
  renderForm();
  $('#ai').hidden = false;
  setTimeout(() => $('#ai-text')?.focus(), 30);
}

function close() {
  clearInterval(timer);
  $('#ai').hidden = true;
  $('#ai').innerHTML = '';
}

/* ---------- step 1: the brief ---------- */
function renderForm(err = '', keep = {}) {
  $('#ai').innerHTML = `
  <div class="ai-box" role="dialog" aria-modal="true" aria-labelledby="ai-h">
    <div class="ai-top"><span class="ai-tag">✦ AI</span><h2 id="ai-h">Build the map from a brief</h2><button class="ai-x" data-ai="close" aria-label="Close">×</button></div>
    <p class="ai-sub">Describe what the client needs: the products, what each should do, screen sizes, rooms, distances. Matrix picks gadgets from your Gallery, wires them and flags the gaps.</p>
    <label for="ai-text">Brief</label>
    <textarea id="ai-text" rows="9" placeholder="e.g. Lobby kiosk: 55&quot; touch screen running a web scroller and image gallery, Wi-Fi, 3 m from the mains.&#10;Immersive room: 6 × 3 m LED wall, 4K media server, 2.1 sound, DMX wash lights, hazer. Rack is 20 m from the wall.">${esc(keep.text || '')}</textarea>
    <div class="ai-file">
      <label class="ai-up"><input type="file" id="ai-file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.tsv,.json,.xlsx,.xls,.ods"><span>Attach a file</span></label>
      <span id="ai-fname" class="ai-fn">${esc(pending.fileName || 'PDF, image, Excel or text · up to 8 MB')}</span>
      ${pending.fileName ? '<button class="ai-link" data-ai="unfile">Remove</button>' : ''}
    </div>
    <div class="ai-opts">
      <label><input type="checkbox" id="ai-one" ${keep.one ? 'checked' : ''}> Keep everything in one product</label>
      <label><input type="checkbox" id="ai-lib" ${keep.lib ? 'checked' : ''}> Use only gadgets in my Gallery</label>
    </div>
    ${err ? `<p class="ai-err">${esc(err)}</p>` : ''}
    <div class="ai-row"><button data-ai="close">Cancel</button><button class="ai-pri" data-ai="run">Build map</button></div>
  </div>`;
  const box = $('#ai .ai-box');
  box.addEventListener('click', onClick);
  $('#ai-file').addEventListener('change', onFile);
}

async function onFile(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  const keep = formValues();
  pending = { file: null, sheetText: '', fileName: '' };
  try {
    if (f.size > MAX_FILE) throw new Error('That file is over 8 MB.');
    if (TEXT_EXT.test(f.name) || f.type.startsWith('text/')) {
      pending.sheetText = `--- ${f.name} ---\n` + (await f.text());
    } else if (SHEET_EXT.test(f.name)) {
      const X = await API.loadXLSX();
      const wb = X.read(await f.arrayBuffer(), { type: 'array' });
      pending.sheetText = wb.SheetNames.map((n) => `--- ${f.name} · ${n} ---\n` + X.utils.sheet_to_csv(wb.Sheets[n])).join('\n\n');
    } else if (BIN_TYPES.test(f.type)) {
      pending.file = { name: f.name, type: f.type, data: await toBase64(f) };
    } else if (/\.docx?$/i.test(f.name)) {
      throw new Error('Word files can’t be read here. Save it as PDF and attach that, or paste the text.');
    } else {
      throw new Error('Use a PDF, image, Excel, CSV or text file.');
    }
    pending.fileName = `${f.name} · ${Math.max(1, Math.round(f.size / 1024))} KB`;
    renderForm('', keep);
  } catch (err) {
    renderForm(err.message || String(err), keep);
  }
}

const toBase64 = (f) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(new Error('Couldn’t read the file.'));
  r.readAsDataURL(f);
});

const formValues = () => ({ text: $('#ai-text')?.value || '', one: $('#ai-one')?.checked, lib: $('#ai-lib')?.checked });

async function onClick(e) {
  const b = e.target.closest('[data-ai]');
  if (!b) return;
  const a = b.dataset.ai;
  if (a === 'close') return close();
  if (a === 'unfile') { const k = formValues(); pending = { file: null, sheetText: '', fileName: '' }; return renderForm('', k); }
  if (a === 'run') return run(formValues());
  if (a === 'back') return renderForm('', plan?.opts || {});
  if (a === 'add') return commit();
}

/* ---------- step 2: ask the AI ---------- */
function catalog() {
  const S = API.S();
  return S.lib.gadgets.map((g) => g.cat === 'Content'
    ? { id: g.id, name: g.name, cat: 'Content', model: g.model, qty: (g.cm || []).map((m) => [m.k, m.l, m.u, m.def]) }
    : {
        id: g.id, name: g.name, cat: g.cat, model: g.model, spec: g.spec,
        draw: g.draw || 0, supply: g.supply || 0, ...(API.isHost(g) ? { host: 1 } : {}),
        ports: g.ports.map((p) => [p.id, p.n, p.sig, p.dir, p.req ? 1 : 0, p.plus ? 1 : 0]),
      });
}

async function run(opts) {
  const text = [opts.text.trim(), pending.sheetText].filter(Boolean).join('\n\n');
  if (!text && !pending.file) return renderForm('Write a brief or attach a file first.', opts);
  if (text.length > MAX_TEXT) return renderForm(`That’s ${text.length.toLocaleString()} characters. Keep the brief under ${MAX_TEXT.toLocaleString()}, or run it in parts.`, opts);

  const t0 = Date.now();
  $('#ai').innerHTML = `
  <div class="ai-box ai-wait" role="dialog" aria-modal="true" aria-live="polite">
    <div class="ai-spin" aria-hidden="true"></div>
    <h2>Reading the brief and wiring the map…</h2>
    <p class="ai-sub">This can take a minute or two for a big brief. <span id="ai-t">0 s</span></p>
  </div>`;
  timer = setInterval(() => { const el = $('#ai-t'); if (el) el.textContent = Math.round((Date.now() - t0) / 1000) + ' s'; }, 1000);

  let res;
  try {
    const { data, error } = await supabase.functions.invoke('ai-map', {
      body: { text, file: pending.file, catalog: catalog(), oneProduct: !!opts.one, libraryOnly: !!opts.lib },
    });
    if (error) throw await readFnError(error);
    if (!data?.result) throw new Error(data?.error || 'The AI didn’t return a map.');
    res = data.result;
  } catch (err) {
    clearInterval(timer);
    return renderForm(err.message || String(err), opts);
  }
  clearInterval(timer);
  plan = build(res);
  plan.opts = opts;
  renderPreview();
}

async function readFnError(error) {
  const ctx = error?.context;
  if (ctx && typeof ctx.json === 'function') {
    if (ctx.status === 404) return new Error('The AI builder isn’t set up yet. Deploy the ai-map Edge Function in Supabase (see README).');
    try { const j = await ctx.json(); if (j?.error) return new Error(j.error); } catch { /* not JSON */ }
    return new Error(`The AI builder answered with error ${ctx.status}.`);
  }
  if (/failed to send|fetch/i.test(error?.message || '')) return new Error('Couldn’t reach the AI builder. Check the ai-map function is deployed, then try again.');
  return error instanceof Error ? error : new Error(String(error));
}

/* ---------- step 3: check the plan against MATRIX rules ---------- */
function build(res) {
  const { gad, slug, uid, SIG, isHost } = API;
  const warn = [];
  const newG = [];
  const byKey = {};
  const okCat = ['Electrical', 'Networking', 'Electronic gadgets'];

  (res.new_gadgets || []).forEach((ng) => {
    if (!ng?.key || !ng?.name) return;
    const id = 'ai-' + slug(ng.name).slice(0, 24) + '-' + uid().slice(0, 4);
    const seen = new Set();
    const ports = (ng.ports || []).filter((p) => {
      if (!SIG[p.signal] || !['in', 'out'].includes(p.dir) || !p.name) { warn.push(`${ng.name}: skipped port “${p.name || '?'}” (unknown signal or direction).`); return false; }
      return true;
    }).map((p) => {
      let pid = id + '-' + slug(p.name), k = 2;
      while (seen.has(pid)) pid = id + '-' + slug(p.name) + '-' + k++;
      seen.add(pid);
      return { id: pid, n: p.name, sig: p.signal, dir: p.dir, req: !!p.required, spec: p.spec || '', plus: !!p.can_add_more };
    });
    const g = {
      id, name: ng.name, cat: okCat.includes(ng.cat) ? ng.cat : 'Electronic gadgets', model: ng.model || '', spec: ng.spec || '',
      draw: Math.max(0, +ng.draw_w || 0), supply: Math.max(0, +ng.supply || 0), cost: Math.max(0, Math.round(+ng.cost_inr || 0)),
      mods: 0, ports, pf: 0.9, eff: 1, phase: 1, poeBudget: 0, ai: true,
    };
    byKey[ng.key] = g;
    newG.push(g);
  });

  const G = (k) => byKey[k] || gad(k);
  const products = (res.products || []).map((rp) => {
    const p = { id: 'p' + uid(), name: (rp.name || 'AI product').slice(0, 60), map: { nodes: [], wires: [] }, mat: [], tidy: true, aiSummary: rp.summary || '' };
    const refs = {};
    const cards = [];
    const pw = [];

    (rp.nodes || []).forEach((rn) => {
      const g = G(rn.gadget);
      if (!g) { pw.push(`Skipped “${rn.ref}”: gadget “${rn.gadget}” isn’t in the Gallery.`); return; }
      if (refs[rn.ref]) { pw.push(`Skipped a second card called “${rn.ref}”.`); return; }
      const n = { id: 'n' + uid(), gid: g.id, x: 0, y: 0, extra: [] };
      if (g.cat === 'Content' && rn.content_qty) {
        const keys = new Set((g.cm || []).map((m) => m.k));
        const cq = {};
        Object.entries(rn.content_qty).forEach(([k, v]) => { if (keys.has(k) && Number.isFinite(+v) && +v >= 0) cq[k] = Math.round(+v); });
        if (Object.keys(cq).length) n.cq = cq;
      }
      refs[rn.ref] = { n, g, host: rn.host };
      p.map.nodes.push(n);
      cards.push({ name: g.name, why: rn.why || '', ai: !!g.ai });
    });

    // content runs on a computer in the same product
    Object.values(refs).filter((r) => r.g.cat === 'Content').forEach((r) => {
      const h = refs[r.host];
      if (h && isHost(h.g)) r.n.host = h.n.id;
      else {
        const any = Object.values(refs).find((x) => isHost(x.g));
        if (any) { r.n.host = any.n.id; if (r.host) pw.push(`${r.g.name} put on ${any.g.name}: “${r.host}” isn’t a computer.`); }
      }
    });

    const used = new Set();
    const portsOf = (R) => [...R.g.ports, ...R.n.extra];
    const findPort = (R, name) => {
      const k = String(name || '').toLowerCase();
      return portsOf(R).find((q) => q.id.toLowerCase() === k) || portsOf(R).find((q) => q.n.toLowerCase() === k) || portsOf(R).find((q) => slug(q.n) === slug(k));
    };
    const take = (R, port) => {
      if (SIG[port.sig] === 'wl') return port.id;
      const key = (id) => R.n.id + '|' + id;
      if (!used.has(key(port.id))) { used.add(key(port.id)); return port.id; }
      const base = port.of ? R.g.ports.find((q) => q.id === port.of) || port : port;
      const same = portsOf(R).find((q) => q.sig === base.sig && q.dir === base.dir && !used.has(key(q.id)));
      if (same) { used.add(key(same.id)); return same.id; }
      const plus = R.g.ports.find((q) => q.plus && q.sig === base.sig && q.dir === base.dir);
      if (plus) {
        const sib = [plus, ...R.n.extra.filter((x) => x.of === plus.id)], last = sib[sib.length - 1];
        const m = last.n.match(/^(.*?)(\d+)$/), nm = m ? m[1] + (+m[2] + 1) : last.n + ' 2';
        const x = { id: 'x' + uid(), n: nm, sig: plus.sig, dir: plus.dir, req: false, spec: plus.spec, of: plus.id };
        R.n.extra.push(x);
        used.add(key(x.id));
        return x.id;
      }
      return null;
    };

    (rp.wires || []).forEach((rw) => {
      let A = refs[rw.from], B = refs[rw.to];
      const label = `${rw.from} → ${rw.to}`;
      if (!A || !B) { pw.push(`Skipped cable ${label}: a card is missing.`); return; }
      let a = findPort(A, rw.from_port), b = findPort(B, rw.to_port);
      if (!a || !b) { pw.push(`Skipped cable ${label}: port “${!a ? rw.from_port : rw.to_port}” not found.`); return; }
      if (a.dir === 'in' && b.dir === 'out') { [A, B, a, b] = [B, A, b, a]; }
      if (a.dir === b.dir) { pw.push(`Skipped cable ${label}: both ends are ${a.dir}puts.`); return; }
      const ok = a.sig === b.sig || [a.sig, b.sig].every((s) => s === 'Ethernet' || s === 'PoE');
      if (!ok) { pw.push(`Skipped cable ${label}: ${a.sig} can’t go into ${b.sig}.`); return; }
      const pb = take(B, b);
      if (!pb) { pw.push(`Skipped cable ${label}: ${B.g.name} has no free ${b.sig} input.`); return; }
      const pa = take(A, a);
      if (!pa) { used.delete(B.n.id + '|' + pb); pw.push(`Skipped cable ${label}: ${A.g.name} has no free ${a.sig} output.`); return; }
      const wl = SIG[a.sig] === 'wl';
      p.map.wires.push({ id: 'w' + uid(), a: { n: A.n.id, p: pa }, b: { n: B.n.id, p: pb }, len: wl ? 0 : Math.max(0, Math.round((+rw.length_m || 0) * 10) / 10) });
    });

    return { p, cards, warn: pw };
  }).filter((x) => x.p.map.nodes.length);

  // only keep new gadgets that a card actually uses
  const usedG = new Set(products.flatMap(({ p }) => p.map.nodes.map((n) => n.gid)));
  return { products, newG: newG.filter((g) => usedG.has(g.id)), warn, assumptions: res.assumptions || [], questions: res.questions || [] };
}

/* ---------- step 4: preview and add ---------- */
function renderPreview() {
  const { products, newG, warn, assumptions, questions } = plan;
  const list = (title, items, cls = '') => items.length ? `<h3>${title}</h3><ul class="ai-list ${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const skipped = products.reduce((a, x) => a + x.warn.length, 0) + warn.length;
  $('#ai').innerHTML = `
  <div class="ai-box ai-wide" role="dialog" aria-modal="true" aria-labelledby="ai-h">
    <div class="ai-top"><span class="ai-tag">✦ AI</span><h2 id="ai-h">${products.length ? `${products.length} product${products.length > 1 ? 's' : ''} planned` : 'Nothing to add'}</h2><button class="ai-x" data-ai="close" aria-label="Close">×</button></div>
    <p class="ai-sub">${products.length ? 'Check it, then add it to the Mapper. The Gaps tab will show anything still missing, and you can edit every card and cable after.' : 'The AI didn’t return any cards that match your Gallery. Go back and add more detail to the brief.'}</p>
    <div class="ai-scroll">
      ${products.map(({ p, cards, warn: w }) => `
        <section class="ai-prod">
          <div class="ai-ph"><b>${esc(p.name)}</b><span>${p.map.nodes.length} card${p.map.nodes.length === 1 ? '' : 's'} · ${p.map.wires.length} cable${p.map.wires.length === 1 ? '' : 's'}</span></div>
          ${p.aiSummary ? `<p class="ai-sum">${esc(p.aiSummary)}</p>` : ''}
          <ul class="ai-cards">${cards.map((c) => `<li title="${esc(c.why)}">${esc(c.name)}${c.ai ? ' <em>new</em>' : ''}${c.why ? `<small>${esc(c.why)}</small>` : ''}</li>`).join('')}</ul>
          ${w.length ? `<details class="ai-skip"><summary>${w.length} item${w.length > 1 ? 's' : ''} skipped</summary><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
        </section>`).join('')}
      ${newG.length ? `<h3>New gadgets for the Gallery</h3><p class="ai-note">Not in your Gallery yet. Prices and ports are the AI’s estimate: check them in Gallery before you trust the cost.</p>
        <ul class="ai-list">${newG.map((g) => `<li><b>${esc(g.name)}</b> · ${esc(g.cat === 'Electronic gadgets' ? 'Electronics' : g.cat)} · ${g.ports.length} ports · ${API.rs(g.cost)}</li>`).join('')}</ul>` : ''}
      ${list('Assumptions', assumptions)}
      ${list('Confirm with the client', questions, 'q')}
      ${warn.length ? list('Skipped', warn) : ''}
    </div>
    <div class="ai-row">${skipped ? `<span class="ai-cnt">${skipped} skipped</span>` : ''}<button data-ai="back">Edit brief</button>${products.length ? '<button class="ai-pri" data-ai="add">Add to Mapper</button>' : ''}</div>
  </div>`;
  $('#ai .ai-box').addEventListener('click', onClick);
}

function commit() {
  const S = API.S();
  const { products, newG } = plan;
  newG.forEach((g) => S.lib.gadgets.push(g));
  products.forEach(({ p }) => {
    delete p.aiSummary;
    S.products.push(p);
    API.autoLayout(p);
    p.tidy = true;
    p.tidyOn = true;
  });
  API.save();
  close();
  const first = products[0].p;
  API.go('mapper');
  requestAnimationFrame(() => API.openProd(first.id));
  API.toast(`${products.length} product${products.length > 1 ? 's' : ''} added. Check the Gaps tab.`);
}
