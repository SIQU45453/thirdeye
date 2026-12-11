// Factures: photo of a handwritten invoice -> clean invoice + what each client owes.
// Everything stays on the phone (localStorage + IndexedDB for photos).
'use strict';
const $ = (s) => document.querySelector(s);
const P = window.FactureParser;

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('Mémoire du téléphone pleine'); return false; } },
};
const db = {
  inv: () => store.get('fx_invoices', []),
  pay: () => store.get('fx_payments', []),
  cli: () => store.get('fx_clients', {}),
  saveInv: (a) => store.set('fx_invoices', a),
  savePay: (a) => store.set('fx_payments', a),
  saveCli: (o) => store.set('fx_clients', o),
};
const settings = () => ({ shop: '', addr: '', tel: '', cur: 'DH', ...store.get('fx_settings', {}) });
const KEY = 'te_gkey'; // same Google key as ThirdEye (same site)

// photos in IndexedDB
const idb = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => {
    const r = indexedDB.open('factures', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('photos', mode); const q = fn(t.objectStore('photos')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { put: (id, blob) => tx('readwrite', (s) => s.put(blob, id)), get: (id) => tx('readonly', (s) => s.get(id)), del: (id) => tx('readwrite', (s) => s.delete(id)) };
})();

// ---------- helpers ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const num = (s) => { const n = P.parseNum(String(s || '').replace(/\s/g, '')); return n == null ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;
const numIn = (n) => (n || n === 0) && n !== '' ? (r2(n) % 1 ? r2(n).toFixed(2) : String(r2(n))).replace('.', ',') : '';
function money(n, cur = settings().cur) {
  const v = r2(n || 0);
  return v.toLocaleString('fr-FR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + (cur ? ' ' + cur : '');
}
function fmtDate(d) { if (!d) return ''; const [y, m, j] = d.split('-'); return `${j}/${m}/${y}`; }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT;
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms); }

// clients: canonical names from invoices + payments
function clientNames() {
  const s = new Set();
  db.inv().forEach((i) => i.client && s.add(i.client));
  db.pay().forEach((p) => p.client && s.add(p.client));
  return [...s].sort((a, b) => a.localeCompare(b, 'fr'));
}
function balances() {
  const b = {};
  for (const i of db.inv()) { const k = i.client || '—'; b[k] = b[k] || { owed: 0, last: '', n: 0 }; b[k].owed += (i.total || 0) - (i.paid || 0); b[k].n++; if ((i.date || '') > b[k].last) b[k].last = i.date || ''; }
  for (const p of db.pay()) { const k = p.client; b[k] = b[k] || { owed: 0, last: '', n: 0 }; b[k].owed -= p.amount || 0; if ((p.date || '') > b[k].last) b[k].last = p.date || ''; }
  for (const k in b) b[k].owed = r2(b[k].owed);
  return b;
}

// ---------- navigation ----------
const views = ['home', 'read', 'edit', 'doc', 'client', 'set'];
const stack = [];
function show(v, title, push = true) {
  if (push && stack[stack.length - 1] !== v) { stack.push(v); if (v !== 'home') history.pushState({ v }, ''); }
  views.forEach((x) => $('#v-' + x).classList.toggle('hidden', x !== v));
  $('#title').textContent = title || 'Factures';
  $('#backBtn').classList.toggle('hidden', v === 'home');
  window.scrollTo(0, 0);
  if (v === 'home') { stack.length = 0; stack.push('home'); renderHome(); }
}
function back() {
  stack.pop();
  const v = stack[stack.length - 1] || 'home';
  if (v === 'client' && current.client) openClient(current.client, false);
  else if (v === 'doc' && current.invId) openDoc(current.invId, false);
  else show('home', '', false);
}
$('#backBtn').onclick = () => history.back();
window.addEventListener('popstate', () => back());

const current = { client: null, invId: null, edit: null };

// ---------- home ----------
let tab = 'clients';
document.querySelectorAll('.tab').forEach((b) => b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b)); renderHome(); });
$('#search').oninput = () => renderHome();

function renderHome() {
  $('#keyHint').classList.toggle('hidden', !!store.get(KEY, ''));
  const bal = balances();
  $('#owedAll').textContent = money(Object.values(bal).reduce((s, b) => s + Math.max(0, b.owed), 0));
  const q = P.normName($('#search').value);
  const list = $('#list'); list.innerHTML = '';
  let rows = 0;
  if (tab === 'clients') {
    const names = Object.keys(bal).filter((n) => !q || P.normName(n).includes(q)).sort((a, b) => bal[b].owed - bal[a].owed || a.localeCompare(b, 'fr'));
    for (const n of names) {
      const b = bal[n], li = document.createElement('li');
      li.innerHTML = `<div class="main"><div class="name">${esc(n)}</div><div class="sub">${b.n} facture${b.n > 1 ? 's' : ''}${b.last ? ' · ' + fmtDate(b.last) : ''}</div></div><div class="amt ${b.owed <= 0 ? 'zero' : ''}">${b.owed <= 0 ? '✔ payé' : money(b.owed)}</div>`;
      li.onclick = () => openClient(n);
      list.appendChild(li); rows++;
    }
  } else {
    const inv = db.inv().filter((i) => !q || P.normName(i.client).includes(q)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);
    for (const i of inv) {
      const li = document.createElement('li');
      li.innerHTML = `<img class="thumb" alt=""><div class="main"><div class="name">${esc(i.client || '—')}</div><div class="sub">${fmtDate(i.date)}${i.number ? ' · N° ' + esc(i.number) : ''} · ${i.items.length} ligne${i.items.length > 1 ? 's' : ''}</div></div><div class="amt">${money(i.total)}</div>`;
      if (i.photo) idb.get(i.photo).then((b) => { if (b) li.querySelector('img').src = URL.createObjectURL(b); }).catch(() => {});
      else li.querySelector('img').remove();
      li.onclick = () => openDoc(i.id);
      list.appendChild(li); rows++;
    }
  }
  $('#empty').classList.toggle('hidden', rows > 0 || !!q);
}

// ---------- photo -> text ----------
async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
function resized(img, max, q = 0.88) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', q));
}
const blobToB64 = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(b); });

async function visionRead(blob, key) {
  const body = { requests: [{ image: { content: await blobToB64(blob) }, features: [{ type: 'DOCUMENT_TEXT_DETECTION' }] }] };
  const r = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
  const res = (j.responses || [])[0] || {};
  if (res.error) throw new Error(res.error.message);
  return res;
}

async function onPhoto(file) {
  if (!file) return;
  const key = store.get(KEY, '');
  const img = await loadImage(file);
  const keep = await resized(img, 1400, 0.8);
  $('#readImg').src = URL.createObjectURL(keep);
  let parsed = null, err = '';
  if (key && navigator.onLine) {
    show('read', 'Lecture…');
    $('#readMsg').textContent = "Lecture de l'écriture…";
    try { parsed = P.parseVision(await visionRead(await resized(img, 2000, 0.9), key)); }
    catch (e) { err = e.message || String(e); }
  } else err = key ? 'Pas d\'internet' : '';
  startEdit({ photoBlob: keep, parsed, err });
}
$('#camIn').onchange = (e) => { onPhoto(e.target.files[0]); e.target.value = ''; };
$('#galIn').onchange = (e) => { onPhoto(e.target.files[0]); e.target.value = ''; };
$('#manualBtn').onclick = () => startEdit({});
$('#keyLink').onclick = (e) => { e.preventDefault(); openSettings(); };

// ---------- edit / review ----------
function startEdit({ inv, photoBlob, parsed, err }) {
  current.edit = { id: inv ? inv.id : null, photoBlob: photoBlob || null, photo: inv ? inv.photo : null, created: inv ? inv.created : Date.now(), raw: inv ? inv.raw : '' };
  const names = clientNames();
  $('#clientNames').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
  const v = $('#verdict'); v.className = 'verdict hidden';
  let data;
  if (inv) data = { buyer: inv.client, date: inv.date, number: inv.number, items: inv.items, total: inv.total, paid: inv.paid };
  else if (parsed) {
    data = { buyer: parsed.buyer.value, date: parsed.date.value || today(), number: parsed.number.value, items: parsed.items, total: parsed.total.value, paid: 0 };
    current.edit.raw = parsed.rawText;
    const c = parsed.checks, low = [];
    if (!parsed.buyer.value) low.push('le nom');
    if (!parsed.total.value) low.push('le total');
    if (c.itemsMatchTotal === true && !low.length) { v.className = 'verdict ok'; v.textContent = `✔ Les lignes donnent bien le total (${money(parsed.total.value)}). Vérifiez le nom puis enregistrez.`; }
    else { v.className = 'verdict warn'; v.textContent = '⚠ À vérifier : ' + (low.length ? 'je n\'ai pas trouvé ' + low.join(' ni ') + '. ' : '') + (c.itemsMatchTotal === false ? `La somme des lignes (${money(c.sum)}) n'est pas égale au total écrit (${money(parsed.total.value)}). Les cases orange sont à regarder.` : 'Comparez avec la photo.'); }
    $('#fBuyer').classList.toggle('low', !parsed.buyer.value || parsed.buyer.conf < 0.7);
    $('#fTotal').classList.toggle('low', !parsed.total.value || parsed.total.conf < 0.7 || c.itemsMatchTotal === false);
  } else {
    data = { buyer: '', date: today(), number: '', items: [], total: 0, paid: 0 };
    if (err) { v.className = 'verdict warn'; v.textContent = '⚠ Lecture impossible (' + err + '). Remplissez à la main en regardant la photo.'; }
    $('#fBuyer').classList.remove('low'); $('#fTotal').classList.remove('low');
  }
  if (inv) { $('#fBuyer').classList.remove('low'); $('#fTotal').classList.remove('low'); }
  $('#fBuyer').value = data.buyer || ''; $('#fDate').value = data.date || today(); $('#fNum').value = data.number || '';
  $('#items').innerHTML = '';
  (data.items.length ? data.items : [{}]).forEach(addItemRow);
  $('#fTotal').value = data.total ? numIn(data.total) : '';
  $('#fPaid').value = data.paid ? numIn(data.paid) : '0';
  totalTouched = !!(inv || (parsed && parsed.total.value && !parsed.total.computed));
  $('#rawText').textContent = current.edit.raw || '';
  $('.raw').classList.toggle('hidden', !current.edit.raw);
  // photo
  const pb = $('#photoBox');
  pb.classList.add('hidden');
  if (photoBlob) { $('#editImg').src = URL.createObjectURL(photoBlob); pb.classList.remove('hidden'); }
  else if (inv && inv.photo) idb.get(inv.photo).then((b) => { if (b) { $('#editImg').src = URL.createObjectURL(b); pb.classList.remove('hidden'); } });
  checkMatch();
  recalc();
  show('edit', inv ? 'Modifier' : 'Vérifier la facture', true);
}

let totalTouched = false;
function addItemRow(it = {}) {
  const d = document.createElement('div'); d.className = 'it' + (it.ok === false ? ' bad' : '');
  const f = numIn;
  d.innerHTML = `<input class="num qty" inputmode="decimal" value="${f(it.qty ?? (it.label ? 1 : ''))}"><input class="lbl" value="${esc(it.label && it.label !== '—' ? it.label : '')}" placeholder="article"><input class="num pu" inputmode="decimal" value="${f(it.price)}"><input class="num amt" inputmode="decimal" value="${f(it.amount)}"><button class="x" aria-label="Supprimer la ligne">×</button>`;
  if ((it.conf ?? 1) < 0.6) d.querySelectorAll('input').forEach((i) => i.classList.add('low'));
  const [q, , pu, amt] = d.querySelectorAll('input');
  const fromQP = () => { if (q.value && pu.value) amt.value = numIn(num(q.value) * num(pu.value)); d.classList.remove('bad'); recalc(); };
  q.oninput = fromQP; pu.oninput = fromQP;
  amt.oninput = () => { d.classList.remove('bad'); recalc(); };
  d.querySelector('.x').onclick = () => { d.remove(); recalc(); };
  $('#items').appendChild(d);
}
$('#addItem').onclick = () => { addItemRow({}); $('#items').lastElementChild.querySelector('.lbl').focus(); };

function readItems() {
  return [...document.querySelectorAll('#items .it')].map((d) => {
    const [q, l, pu, a] = d.querySelectorAll('input');
    return { qty: num(q.value) || (l.value || a.value ? 1 : 0), label: l.value.trim(), price: num(pu.value), amount: num(a.value) };
  }).filter((i) => i.label || i.amount);
}
function recalc() {
  const sum = r2(readItems().reduce((s, i) => s + i.amount, 0));
  $('#sumLines').textContent = money(sum);
  if (!totalTouched) $('#fTotal').value = sum ? numIn(sum) : '';
  const tot = num($('#fTotal').value);
  $('#sumLines').style.color = sum && tot && Math.abs(sum - tot) > 0.01 ? 'var(--warn)' : '';
  $('#restOut').textContent = money(tot - num($('#fPaid').value));
}
$('#fTotal').oninput = () => { totalTouched = !!$('#fTotal').value; $('#fTotal').classList.remove('low'); recalc(); };
$('#fPaid').oninput = recalc;

// suggest an existing client when the read name is close (handwriting spelling)
function checkMatch() {
  const chip = $('#matchChip'); chip.classList.add('hidden');
  const v = $('#fBuyer').value.trim(); if (!v) return;
  const names = clientNames();
  if (names.includes(v)) return;
  const m = P.matchClient(v, names);
  if (m) { chip.textContent = `C'est « ${m.name} » ? Toucher pour choisir`; chip.onclick = () => { $('#fBuyer').value = m.name; $('#fBuyer').classList.remove('low'); chip.classList.add('hidden'); }; chip.classList.remove('hidden'); }
}
$('#fBuyer').oninput = () => { $('#fBuyer').classList.remove('low'); checkMatch(); };
$('#photoBox').onclick = () => { $('#bigImg').src = $('#editImg').src; $('#photoDlg').showModal(); };

$('#saveBtn').onclick = async () => {
  const client = $('#fBuyer').value.trim().replace(/\s+/g, ' ');
  const total = num($('#fTotal').value);
  if (!client) { toast('Écrivez le nom du client'); $('#fBuyer').focus(); return; }
  if (!total) { toast('Écrivez le total'); $('#fTotal').focus(); return; }
  const e = current.edit;
  const inv = { id: e.id || uid(), client, date: $('#fDate').value || today(), number: $('#fNum').value.trim(), items: readItems(), total, paid: num($('#fPaid').value), photo: e.photo, raw: e.raw || '', created: e.created };
  if (e.photoBlob && !e.photo) { inv.photo = 'p_' + inv.id; try { await idb.put(inv.photo, e.photoBlob); } catch { inv.photo = null; } }
  const all = db.inv().filter((i) => i.id !== inv.id); all.push(inv);
  if (!db.saveInv(all)) return;
  toast('✔ Enregistré');
  stack.length = 0; stack.push('home');
  openDoc(inv.id);
};

// ---------- clean document ----------
function shopHead(s) {
  return `<div><div class="shop">${esc(s.shop || 'Mon magasin')}</div>${s.addr ? `<div>${esc(s.addr)}</div>` : ''}${s.tel ? `<div>Tél : ${esc(s.tel)}</div>` : ''}</div>`;
}
function docHtml(inv) {
  const s = settings();
  const rest = r2(inv.total - (inv.paid || 0));
  const rows = inv.items.map((i) => `<tr><td>${esc(i.label || '—')}</td><td class="r">${esc(String(r2(i.qty)).replace('.', ','))}</td><td class="r">${i.price ? money(i.price, '') : ''}</td><td class="r">${money(i.amount, '')}</td></tr>`).join('');
  return `<div class="d-head">${shopHead(s)}<div class="d-title"><b>FACTURE</b>${inv.number ? `<div>N° ${esc(inv.number)}</div>` : ''}<div>${fmtDate(inv.date)}</div></div></div>
  <div class="to"><div class="lbl">Client</div><div class="nm">${esc(inv.client)}</div></div>
  ${inv.items.length ? `<table><thead><tr><th>Article</th><th class="r">Qté</th><th class="r">Prix</th><th class="r">Montant</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
  <div class="sum"><div class="grand"><span>TOTAL</span><span>${money(inv.total)}</span></div>
  ${inv.paid ? `<div><span>Payé</span><span>${money(inv.paid)}</span></div><div class="due"><span>Reste à payer</span><span>${money(rest)}</span></div>` : ''}</div>
  <div class="foot">Copie propre d'une facture écrite à la main.</div>`;
}
function openDoc(id, push = true) {
  const inv = db.inv().find((i) => i.id === id); if (!inv) return show('home');
  current.invId = id; current.client = inv.client;
  $('#doc').innerHTML = docHtml(inv);
  $('#photoBtn').classList.toggle('hidden', !inv.photo);
  show('doc', 'Facture', push);
}
$('#printBtn').onclick = () => { document.body.classList.remove('print-stmt'); window.print(); };
$('#editBtn').onclick = () => { const inv = db.inv().find((i) => i.id === current.invId); if (inv) startEdit({ inv }); };
$('#photoBtn').onclick = async () => { const inv = db.inv().find((i) => i.id === current.invId); const b = inv && inv.photo && await idb.get(inv.photo); if (b) { $('#bigImg').src = URL.createObjectURL(b); $('#photoDlg').showModal(); } };
$('#delBtn').onclick = () => {
  const inv = db.inv().find((i) => i.id === current.invId); if (!inv) return;
  if (!confirm(`Supprimer la facture de ${inv.client} (${money(inv.total)}) ?`)) return;
  db.saveInv(db.inv().filter((i) => i.id !== inv.id)); if (inv.photo) idb.del(inv.photo).catch(() => {});
  toast('Facture supprimée'); show('home');
};
function shareText(text) {
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}
$('#shareBtn').onclick = () => {
  const inv = db.inv().find((i) => i.id === current.invId); if (!inv) return;
  const s = settings();
  const lines = [`*Facture${inv.number ? ' N° ' + inv.number : ''}* — ${s.shop || ''}`.trim(), `Client : ${inv.client}`, `Date : ${fmtDate(inv.date)}`, ''];
  inv.items.forEach((i) => lines.push(`${r2(i.qty)} × ${i.label || '—'} = ${money(i.amount)}`));
  lines.push('', `*TOTAL : ${money(inv.total)}*`);
  if (inv.paid) lines.push(`Payé : ${money(inv.paid)}`, `Reste : ${money(inv.total - inv.paid)}`);
  shareText(lines.join('\n'));
};

// ---------- client ----------
function clientHistory(name) {
  const h = [];
  db.inv().filter((i) => i.client === name).forEach((i) => h.push({ kind: 'inv', date: i.date, amount: i.total, paid: i.paid || 0, id: i.id, number: i.number, created: i.created }));
  db.pay().filter((p) => p.client === name).forEach((p) => h.push({ kind: 'pay', date: p.date, amount: p.amount, note: p.note, id: p.id, created: p.created }));
  return h.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);
}
function openClient(name, push = true) {
  current.client = name;
  const b = balances()[name] || { owed: 0 };
  $('#cName').textContent = name;
  $('#cOwed').textContent = b.owed <= 0 ? '✔ ' + money(0) : money(b.owed);
  $('#cOwed').style.color = b.owed > 0 ? 'var(--bad)' : 'var(--g)';
  $('#cPhone').value = (db.cli()[name] || {}).phone || '';
  const ul = $('#cList'); ul.innerHTML = '';
  for (const e of clientHistory(name)) {
    const li = document.createElement('li');
    if (e.kind === 'inv') {
      li.innerHTML = `<div class="main"><div class="name">Facture${e.number ? ' N° ' + esc(e.number) : ''}</div><div class="sub">${fmtDate(e.date)}${e.paid ? ' · payé ' + money(e.paid) : ''}</div></div><div class="amt">${money(e.amount)}</div>`;
      li.onclick = () => openDoc(e.id);
    } else {
      li.className = 'pay';
      li.innerHTML = `<div class="main"><div class="name">💵 Paiement</div><div class="sub">${fmtDate(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</div></div><div class="amt">− ${money(e.amount)}</div>`;
      li.onclick = () => { if (confirm(`Supprimer ce paiement de ${money(e.amount)} ?`)) { db.savePay(db.pay().filter((p) => p.id !== e.id)); openClient(name, false); } };
    }
    ul.appendChild(li);
  }
  $('#stmt').innerHTML = stmtHtml(name);
  show('client', 'Client', push);
}
$('#cPhone').onchange = () => { const c = db.cli(); c[current.client] = { ...(c[current.client] || {}), phone: $('#cPhone').value.trim() }; db.saveCli(c); toast('Téléphone enregistré'); };
$('#payBtn').onclick = () => { $('#payAmt').value = ''; $('#payDate').value = today(); $('#payNote').value = ''; $('#payDlg').showModal(); setTimeout(() => $('#payAmt').focus(), 50); };
$('#payDlg').addEventListener('close', () => {
  if ($('#payDlg').returnValue !== 'ok') return;
  const amount = num($('#payAmt').value); if (!amount) return;
  const all = db.pay(); all.push({ id: uid(), client: current.client, date: $('#payDate').value || today(), amount, note: $('#payNote').value.trim(), created: Date.now() });
  db.savePay(all); toast('✔ Paiement enregistré'); openClient(current.client, false);
});
function stmtHtml(name) {
  const s = settings(), b = balances()[name] || { owed: 0 };
  const h = clientHistory(name).reverse();
  const rows = h.map((e) => e.kind === 'inv'
    ? `<tr><td>${fmtDate(e.date)}</td><td>Facture${e.number ? ' N° ' + esc(e.number) : ''}</td><td class="r">${money(e.amount, '')}</td><td class="r">${e.paid ? money(e.paid, '') : ''}</td></tr>`
    : `<tr><td>${fmtDate(e.date)}</td><td>Paiement${e.note ? ' (' + esc(e.note) + ')' : ''}</td><td></td><td class="r">${money(e.amount, '')}</td></tr>`).join('');
  return `<div class="d-head">${shopHead(s)}<div class="d-title"><b>RELEVÉ</b><div>${fmtDate(today())}</div></div></div>
  <div class="to"><div class="lbl">Client</div><div class="nm">${esc(name)}</div></div>
  <table><thead><tr><th>Date</th><th>Détail</th><th class="r">Achats</th><th class="r">Payé</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="sum"><div class="grand"><span>Reste à payer</span><span>${money(Math.max(0, b.owed))}</span></div></div>`;
}
$('#stmtPrint').onclick = () => { document.body.classList.add('print-stmt'); window.print(); setTimeout(() => document.body.classList.remove('print-stmt'), 1000); };
$('#stmtShare').onclick = () => {
  const name = current.client, s = settings(), b = balances()[name] || { owed: 0 };
  const lines = [`Bonjour ${name},`, `Voici votre relevé${s.shop ? ' chez ' + s.shop : ''} :`, ''];
  clientHistory(name).reverse().forEach((e) => lines.push(e.kind === 'inv' ? `${fmtDate(e.date)} : facture ${money(e.amount)}${e.paid ? ' (payé ' + money(e.paid) + ')' : ''}` : `${fmtDate(e.date)} : paiement −${money(e.amount)}`));
  lines.push('', `*Reste à payer : ${money(Math.max(0, b.owed))}*`, 'Merci !');
  const text = lines.join('\n');
  const phone = ((db.cli()[name] || {}).phone || '').replace(/[^\d+]/g, '');
  if (phone) {
    const intl = phone.startsWith('+') ? phone.slice(1) : phone.startsWith('00') ? phone.slice(2) : phone.startsWith('0') ? '212' + phone.slice(1) : phone;
    window.open(`https://wa.me/${intl}?text=${encodeURIComponent(text)}`, '_blank');
  } else shareText(text);
};
$('#renameBtn').onclick = () => {
  const old = current.client;
  const nn = (prompt('Nouveau nom (écrivez le nom d\'un client existant pour fusionner) :', old) || '').trim().replace(/\s+/g, ' ');
  if (!nn || nn === old) return;
  db.saveInv(db.inv().map((i) => i.client === old ? { ...i, client: nn } : i));
  db.savePay(db.pay().map((p) => p.client === old ? { ...p, client: nn } : p));
  const c = db.cli(); if (c[old]) { c[nn] = { ...c[old], ...(c[nn] || {}) }; delete c[old]; db.saveCli(c); }
  toast('✔ Client renommé'); openClient(nn, false);
};

// ---------- settings ----------
function openSettings() {
  const s = settings();
  $('#sShop').value = s.shop; $('#sAddr').value = s.addr; $('#sTel').value = s.tel; $('#sCur').value = s.cur; $('#sKey').value = store.get(KEY, '');
  show('set', 'Réglages');
}
$('#setBtn').onclick = openSettings;
$('#setSave').onclick = () => {
  store.set('fx_settings', { shop: $('#sShop').value.trim(), addr: $('#sAddr').value.trim(), tel: $('#sTel').value.trim(), cur: $('#sCur').value.trim() });
  const k = $('#sKey').value.trim(); if (k) store.set(KEY, k); else localStorage.removeItem(KEY);
  toast('✔ Réglages enregistrés'); show('home');
};
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
$('#bkOut').onclick = () => download(`factures-sauvegarde-${today()}.json`, JSON.stringify({ app: 'factures', v: 1, invoices: db.inv(), payments: db.pay(), clients: db.cli(), settings: settings() }), 'application/json');
$('#bkIn').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== 'factures') throw new Error('fichier');
    if (!confirm(`Restaurer ${j.invoices.length} factures et ${j.payments.length} paiements ? Les données actuelles seront remplacées.`)) return;
    db.saveInv(j.invoices || []); db.savePay(j.payments || []); db.saveCli(j.clients || {}); if (j.settings) store.set('fx_settings', j.settings);
    toast('✔ Données restaurées'); show('home');
  } catch { toast('Ce fichier n\'est pas une sauvegarde de Factures'); }
};
$('#csvOut').onclick = () => {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const n = (v) => String(r2(v || 0)).replace('.', ',');
  const out = ['Type;Date;Client;N° facture;Article;Qté;Prix;Montant;Payé'];
  for (const i of db.inv()) {
    if (!i.items.length) out.push(['Facture', i.date, q(i.client), q(i.number), '', '', '', n(i.total), n(i.paid)].join(';'));
    i.items.forEach((it, k) => out.push(['Facture', i.date, q(i.client), q(i.number), q(it.label), n(it.qty), n(it.price), n(it.amount), k === 0 ? n(i.paid) : ''].join(';')));
  }
  for (const p of db.pay()) out.push(['Paiement', p.date, q(p.client), '', q(p.note), '', '', '', n(p.amount)].join(';'));
  out.push('', 'Client;Reste à payer');
  const b = balances(); Object.keys(b).sort().forEach((k) => out.push(`${q(k)};${n(b[k].owed)}`));
  download(`factures-${today()}.csv`, '﻿' + out.join('\r\n'), 'text/csv');
};

// ---------- start ----------
show('home');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
