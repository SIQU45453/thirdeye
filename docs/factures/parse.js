// Facture parser: turns Google Vision DOCUMENT_TEXT_DETECTION output into
// { buyer, date, number, items:[{qty,label,price,amount}], total, checks }.
// Pure functions, no DOM, so it can be tested with Node.
(function (root) {
  'use strict';

  // ---------- numbers ----------
  const CUR = /(dhs?|mad|dirhams?|drh|€|eur|euros?|درهم|د\.م\.?)$/i;
  const CUR_ANY = /(dhs?|mad|dirhams?|drh|€|eur|euros?|درهم|د\.م\.?)/i;
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function normDigits(s) {
    return String(s).replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
  }

  // Fix handwriting look-alikes, only in tokens that are mostly digits.
  function fixLookalikes(tok) {
    const digits = (tok.match(/\d/g) || []).length;
    const letters = (tok.match(/[A-Za-z]/g) || []).length;
    if (!digits || letters > digits || letters > 2) return tok;
    return tok.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/[S]/g, '5').replace(/[B]/g, '8').replace(/[Z]/g, '2');
  }

  // "1.250,50" -> 1250.5 ; "45,5" -> 45.5 ; "120DH" -> 120 ; returns null if not a number
  function parseNum(raw) {
    if (raw == null) return null;
    let s = normDigits(String(raw)).trim();
    s = s.replace(CUR, '').replace(/^[=:x×*]+/i, '').replace(/[=:\-–]+$/, '').trim();
    s = fixLookalikes(s);
    if (!/^\d[\d.,' ]*$/.test(s)) return null;
    s = s.replace(/[' ]/g, '');
    const lastDot = s.lastIndexOf('.'), lastCom = s.lastIndexOf(',');
    const sep = Math.max(lastDot, lastCom);
    if (sep === -1) return Number(s);
    const after = s.length - sep - 1;
    let intPart, dec = '';
    if (after >= 1 && after <= 2) { intPart = s.slice(0, sep); dec = s.slice(sep + 1); }
    else if (after === 3) { intPart = s; } // thousands separator
    else if (after === 0) { intPart = s.slice(0, sep); }
    else return null;
    intPart = intPart.replace(/[.,]/g, '');
    if (!/^\d+$/.test(intPart) || (dec && !/^\d+$/.test(dec))) return null;
    const n = Number(intPart + (dec ? '.' + dec : ''));
    return Number.isFinite(n) ? n : null;
  }

  // ---------- rows from Vision layout ----------
  function box(v) {
    const xs = v.map((p) => p.x || 0), ys = v.map((p) => p.y || 0);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  function wordsFromVision(resp) {
    const out = [];
    const fta = resp && resp.fullTextAnnotation;
    if (!fta) return out;
    for (const page of fta.pages || []) for (const block of page.blocks || []) for (const para of block.paragraphs || []) for (const w of para.words || []) {
      const text = (w.symbols || []).map((s) => s.text).join('');
      const b = box((w.boundingBox && (w.boundingBox.vertices || w.boundingBox.normalizedVertices)) || [{}]);
      out.push({ text, conf: w.confidence == null ? 1 : w.confidence, ...b });
    }
    return out;
  }

  // Group words into visual rows (tables are split across blocks by Vision, so rebuild rows by height).
  function rowsFromWords(words) {
    const ws = words.filter((w) => w.text.trim()).map((w) => ({ ...w, cy: (w.y0 + w.y1) / 2, h: Math.max(1, w.y1 - w.y0) }));
    ws.sort((a, b) => a.cy - b.cy);
    const rows = [];
    for (const w of ws) {
      let best = null, bestD = Infinity;
      for (const r of rows.slice(-4)) {
        const d = Math.abs(r.cy - w.cy);
        if (d < Math.min(r.h, w.h) * 0.55 && d < bestD) { best = r; bestD = d; }
      }
      if (best) { best.words.push(w); best.cy = (best.cy * (best.words.length - 1) + w.cy) / best.words.length; best.h = Math.max(best.h, w.h); }
      else rows.push({ cy: w.cy, h: w.h, words: [w] });
    }
    for (const r of rows) {
      r.words.sort((a, b) => a.x0 - b.x0);
      r.words = mergeSplitNumbers(r.words);
      r.text = joinWords(r.words);
      r.conf = r.words.reduce((s, w) => s + w.conf, 0) / r.words.length;
    }
    return rows;
  }

  function joinWords(words) {
    let s = '';
    words.forEach((w, i) => {
      if (i && !/^[.,:;)%]/.test(w.text) && !/[(]$/.test(s)) s += ' ';
      s += w.text;
    });
    return s;
  }

  // "1" "250,00" written with a space -> "1250,00"; also "120" "DH" -> one token
  function mergeSplitNumbers(words) {
    const out = [];
    for (const w of words) {
      const prev = out[out.length - 1];
      if (prev) {
        const gap = w.x0 - prev.x1, h = Math.max(prev.y1 - prev.y0, w.y1 - w.y0, 1);
        if (/^\d{1,3}$/.test(normDigits(prev.text)) && /^\d{3}([.,]\d{1,2})?$/.test(normDigits(w.text)) && gap < h * 0.5 && !prev.merged) {
          out[out.length - 1] = { ...prev, text: prev.text + w.text, x1: w.x1, conf: Math.min(prev.conf, w.conf), merged: true, parts: [prev, w] };
          continue;
        }
        if (CUR_ANY.test(w.text) && /^[\d٠-٩][\d٠-٩.,]*$/.test(prev.text) && gap < h) {
          out[out.length - 1] = { ...prev, text: prev.text + w.text, x1: w.x1 };
          continue;
        }
      }
      out.push({ ...w });
    }
    return out;
  }

  function rowsFromText(text) {
    return String(text || '').split(/\n/).map((t) => t.trim()).filter(Boolean).map((t) => {
      const words = t.split(/\s+/).map((x, i) => ({ text: x, conf: 1, x0: i * 20, x1: i * 20 + 12, y0: 0, y1: 10 }));
      const ws = mergeSplitNumbers(words);
      return { text: joinWords(ws), words: ws, conf: 1 };
    });
  }

  // ---------- field detection ----------
  const TOTAL_RE = /\b(total(?:\s*(?:g[ée]n[ée]ral|ttc|net))?|net\s*[àa]\s*payer|[àa]\s*payer|montant\s*(?:total|d[ûu])?|somme|reste|ttc|tot\.?)\b|المجموع|مجموع|الإجمالي|المبلغ/i;
  const SUBTOTAL_RE = /\b(sous[-\s]?total|ht|tva|avance|acompte|remise|vers[ée])\b/i;
  const BUYER_RE = /(?:^|\b)(client|cliente|nom|nom\s*du\s*client|doit|acheteur|m\.|mr\.?|mme\.?|mlle\.?|monsieur|madame|sr\.?|sté|soci[ée]t[ée]|pour)\s*[:.\-]?\s*|(?:السيد|السيدة|الاسم|الزبون|اسم)\s*[:\-]?\s*/i;
  const NOT_NAME_RE = /\b(facture|date|n[°o]|tel|t[ée]l[ée]phone|adresse|ice|rc|patente|total|qt[ée]|quantit[ée]|d[ée]signation|prix|montant)\b/i;
  const HEADER_RE = /\b(qt[ée]|quantit[ée]|d[ée]signation|article|produit|prix|p\.?\s?u|montant|unit|libell[ée])\b|الكمية|الثمن/i;
  const DATE_RE = /\b(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})\b/;
  const NUMBER_RE = /\b(?:facture|fact\.?|bon|n[°o]|num[ée]ro)\s*(?:n[°o]\.?)?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-\/]{0,12})/i;

  function numsInRow(row) {
    const res = [];
    row.words.forEach((w, i) => {
      const n = parseNum(w.text);
      if (n != null && !DATE_RE.test(w.text)) res.push({ n, i, w });
    });
    return res;
  }

  function cleanName(s) {
    return s.replace(/^[\s:.\-–]+|[\s:.\-–]+$/g, '').replace(/\s{2,}/g, ' ')
      .replace(/(^|\s)\S/g, (m) => m.toUpperCase());
  }

  function findBuyer(rows) {
    for (let i = 0; i < Math.min(rows.length, 14); i++) {
      const t = rows[i].text;
      const m = t.match(BUYER_RE);
      if (!m) continue;
      let rest = t.slice(m.index + m[0].length);
      rest = rest.replace(DATE_RE, '').replace(/\b(date|le)\b.*$/i, '').replace(/\btel.*$/i, '');
      rest = rest.replace(/^\s*(m\.|mr\.?|mme\.?|mlle\.?|monsieur|madame|sr\.?)\s+/i, '');
      let name = cleanName(rest);
      if ((!name || name.length < 2) && rows[i + 1] && !NOT_NAME_RE.test(rows[i + 1].text) && numsInRow(rows[i + 1]).length === 0) name = cleanName(rows[i + 1].text);
      if (name && name.length >= 2 && !NOT_NAME_RE.test(name) && !/^\d+$/.test(name)) return { value: name, conf: rows[i].conf };
    }
    return { value: '', conf: 0 };
  }

  function findDate(rows) {
    for (const r of rows) {
      const m = normDigits(r.text).match(DATE_RE);
      if (m) {
        let [, d, mo, y] = m; d = +d; mo = +mo; y = +y;
        if (y < 100) y += 2000;
        if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return { value: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, conf: r.conf };
      }
    }
    return { value: '', conf: 0 };
  }

  function findNumber(rows) {
    for (const r of rows.slice(0, 10)) {
      const m = r.text.match(NUMBER_RE);
      if (m && /\d/.test(m[1])) return { value: m[1], conf: r.conf };
    }
    return { value: '', conf: 0 };
  }

  const close = (a, b) => Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.01);

  // A number written "1 250" was joined; if keeping the pieces apart makes qty x price = amount, trust that.
  function itemFromRow(row) {
    const merged = row.words.some((w) => w.parts);
    const a = itemFromRow1(row);
    if (!merged || (a && a.ok === true)) return a;
    const split = { ...row, words: row.words.flatMap((w) => w.parts || [w]) };
    const b = itemFromRow1(split);
    return b && b.ok === true ? b : a;
  }

  function itemFromRow1(row) {
    const nums = numsInRow(row);
    if (!nums.length) return null;
    const label = row.words.filter((w, i) => !nums.some((n) => n.i === i)).map((w) => w.text).join(' ')
      .replace(/^[\s\-–•*.:x×]+|[\s\-–•*:=x×]+$/g, '').trim();
    if (!/[A-Za-zÀ-ÿ؀-ۿ]{2,}/.test(label)) {
      if (nums.length < 2) return null;
    }
    const v = nums.map((n) => n.n);
    let item;
    if (v.length >= 3) {
      const [a, b, c] = v.slice(-3);
      if (close(a * b, c)) item = { qty: a, price: b, amount: c, ok: true };
      else if (v.length >= 3 && close(v[0] * v[1], v[v.length - 1])) item = { qty: v[0], price: v[1], amount: v[v.length - 1], ok: true };
      else item = { qty: a, price: b, amount: c, ok: false };
    } else if (v.length === 2) {
      // "2 sacs ciment 75" -> qty 2, amount 75 ; or "pain 2 x 1,5"? keep qty first if small integer and left-most
      const leftQty = nums[0].i === 0 && Number.isInteger(v[0]) && v[0] < 1000;
      if (leftQty) item = { qty: v[0], price: v[0] ? v[1] / v[0] : v[1], amount: v[1], ok: null };
      else item = { qty: 1, price: v[1], amount: v[1], ok: null, extra: v[0] };
    } else item = { qty: 1, price: v[0], amount: v[0], ok: null };
    item.price = Math.round(item.price * 100) / 100;
    item.label = label || '—';
    item.conf = row.conf;
    return item;
  }

  function parseRows(rows) {
    const buyer = findBuyer(rows), date = findDate(rows), number = findNumber(rows);
    // total row: last row matching TOTAL_RE that has a number (or next row has one)
    let total = null, totalIdx = -1;
    for (let i = rows.length - 1; i >= 0; i--) {
      const t = rows[i].text;
      if (!TOTAL_RE.test(t) || SUBTOTAL_RE.test(t)) continue;
      let ns = numsInRow(rows[i]);
      let src = rows[i];
      if (!ns.length && rows[i + 1]) { ns = numsInRow(rows[i + 1]); src = rows[i + 1]; }
      if (ns.length) { total = { value: ns[ns.length - 1].n, conf: src.conf }; totalIdx = i; break; }
    }
    // items: rows between header (or buyer) and total that carry amounts
    let start = 0;
    const hdr = rows.findIndex((r) => HEADER_RE.test(r.text));
    if (hdr >= 0 && (totalIdx < 0 || hdr < totalIdx)) start = hdr + 1;
    else {
      // skip top rows that are buyer/date/number lines
      for (let i = 0; i < rows.length; i++) {
        if (BUYER_RE.test(rows[i].text) || DATE_RE.test(rows[i].text) || NUMBER_RE.test(rows[i].text)) start = i + 1;
        else if (i > 6) break;
      }
    }
    const end = totalIdx >= 0 ? totalIdx : rows.length;
    const items = [];
    for (let i = start; i < end; i++) {
      if (TOTAL_RE.test(rows[i].text) || SUBTOTAL_RE.test(rows[i].text) || DATE_RE.test(rows[i].text)) continue;
      const it = itemFromRow(rows[i]);
      if (it) items.push(it);
    }
    const sum = Math.round(items.reduce((s, it) => s + (it.amount || 0), 0) * 100) / 100;
    if (!total && items.length) total = { value: sum, conf: 0.5, computed: true };
    const checks = {
      itemsMatchTotal: items.length && total ? close(sum, total.value) : null,
      sum,
      lineChecks: items.filter((i) => i.ok === true).length,
      lineErrors: items.filter((i) => i.ok === false).length,
    };
    return {
      buyer, date, number, items,
      total: total || { value: 0, conf: 0 },
      checks,
      rawText: rows.map((r) => r.text).join('\n'),
    };
  }

  function parseVision(resp) {
    const words = wordsFromVision(resp);
    const rows = words.length ? rowsFromWords(words) : rowsFromText(resp && resp.fullTextAnnotation && resp.fullTextAnnotation.text);
    return parseRows(rows);
  }

  // ---------- names ----------
  function normName(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\b(m|mr|mme|mlle|monsieur|madame|si|sr)\b\.?/g, '').replace(/[^a-z0-9؀-ۿ ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  // Best existing client for a read name (handwriting -> small spelling errors).
  function matchClient(name, clients) {
    const a = normName(name); if (!a) return null;
    let best = null, bestScore = 0;
    for (const c of clients) {
      const b = normName(c);
      if (!b) continue;
      if (a === b) return { name: c, score: 1 };
      const d = lev(a, b), score = 1 - d / Math.max(a.length, b.length);
      // same words in another order ("Ahmed Alami" / "Alami Ahmed")
      const sa = a.split(' ').sort().join(' '), sb = b.split(' ').sort().join(' ');
      const s2 = sa === sb ? 0.98 : score;
      if (s2 > bestScore) { best = c; bestScore = s2; }
    }
    return bestScore >= 0.75 ? { name: best, score: bestScore } : null;
  }

  const api = { parseNum, parseVision, parseRows, rowsFromText, rowsFromWords, wordsFromVision, matchClient, normName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FactureParser = api;
})(typeof self !== 'undefined' ? self : this);
