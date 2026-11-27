// ThirdEye evidence engine: our own logic, no AI deciding.
// 1. "See": Google Cloud Vision web detection finds pages, names and similar photos for the picture.
// 2. "Link": each name is tied to one exact Wikidata item (through Google's entity id, P646/P2671).
// 3. "Vote": names that agree with each other (a species and its own family) support each other;
//    names written on the pages where the photo appears add votes; vague words are ignored.
// 4. "Check": the winner is cross-checked on iNaturalist (real sightings) and Wikipedia.
// Every step is recorded as evidence so the app can show "why we think so".

const jget = async (url, opt) => { const r = await fetch(url, opt); if (!r.ok) throw new Error(`${r.status} ${new URL(url).hostname}`); return r.json(); };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim();

// Words that describe the photo, not the thing in it.
const VAGUE = new Set(['stock photography', 'photograph', 'image', 'photography', 'close up', 'macro photography', 'wildlife', 'fauna', 'flora', 'organism', 'terrestrial animal',
  'animal', 'animals', 'pet', 'vertebrate', 'invertebrate', 'royalty free', 'illustration', 'getty images', 'shutterstock', 'alamy', 'stock', 'jpeg', 'png', 'desktop wallpaper', 'wallpaper',
  'portrait', 'nature', 'adaptation', 'whiskers', 'snout', 'fur', 'tail', 'eye', 'grass', 'tree', 'plant', 'font', 'design', 'pattern', 'product', 'brand', 'logo', 'text', 'sky', 'water']);
const SOCIAL = /(^|\.)(instagram|facebook|fb|tiktok|twitter|x|pinterest|reddit|youtube|flickr|threads|linkedin|tumblr|vk|snapchat)\.com$/;

export async function visionWebDetect(dataUrl, key) {
  const body = { requests: [{ image: { content: dataUrl.split(',')[1] }, features: [{ type: 'WEB_DETECTION', maxResults: 40 }], imageContext: { webDetectionParams: { includeGeoResults: true } } }] };
  const r = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.responses?.[0]?.error) throw new Error(j.error?.message || j.responses?.[0]?.error?.message || `Vision ${r.status}`);
  return j.responses[0].webDetection || {};
}

async function sparql(q) {
  const j = await jget('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q));
  return j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}
const qidOf = (uri) => uri?.split('/').pop();

// Google entity ids -> Wikidata items (exact link, no guessing by name)
async function linkEntities(mids, lang) {
  if (!mids.length) return {};
  const vals = mids.map((m) => JSON.stringify(m)).join(' ');
  const rows = await sparql(`SELECT ?mid ?item ?label ?sci ?rank ?enwiki ?isTaxon WHERE {
    VALUES ?mid { ${vals} } { ?item wdt:P646 ?mid } UNION { ?item wdt:P2671 ?mid }
    OPTIONAL { ?item rdfs:label ?label FILTER(lang(?label)="${lang}") }
    OPTIONAL { ?item wdt:P225 ?sci } OPTIONAL { ?item wdt:P105 ?rank }
    OPTIONAL { ?enwiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }
  }`);
  const out = {};
  for (const r of rows) if (!out[r.mid]) out[r.mid] = { qid: qidOf(r.item), label: r.label, sci: r.sci, rank: qidOf(r.rank), enTitle: r.enwiki ? decodeURIComponent(r.enwiki.split('/wiki/')[1]).replace(/_/g, ' ') : null };
  return out;
}

// Full family tree (parent taxa) for a set of items
const RANK_ORDER = { Q36732: 1, Q38348: 2, Q37517: 3, Q36602: 4, Q35409: 5, Q34740: 6, Q7432: 7, Q68947: 8, Q2136103: 3.5, Q164280: 5.5, Q227936: 5.7, Q3965313: 6.5, Q5867959: 4.5, Q5867051: 2.5, Q2361851: 3.2 };
export const RANK_NAME = { 1: ['Kingdom', 'Règne'], 2: ['Phylum', 'Embranchement'], 3: ['Class', 'Classe'], 4: ['Order', 'Ordre'], 5: ['Family', 'Famille'], 6: ['Genus', 'Genre'], 7: ['Species', 'Espèce'], 8: ['Subspecies', 'Sous-espèce'] };
async function ancestors(qids, lang) {
  if (!qids.length) return {};
  const rows = await sparql(`SELECT ?item ?anc ?name ?rank ?label WHERE {
    VALUES ?item { ${qids.map((q) => 'wd:' + q).join(' ')} } ?item wdt:P171* ?anc. ?anc wdt:P225 ?name.
    OPTIONAL { ?anc wdt:P105 ?rank } OPTIONAL { ?anc rdfs:label ?label FILTER(lang(?label)="${lang}") } }`);
  const out = {};
  for (const r of rows) {
    const it = qidOf(r.item); (out[it] ||= new Map());
    const a = qidOf(r.anc); if (!out[it].has(a)) out[it].set(a, { qid: a, name: r.name, label: r.label || '', rank: RANK_ORDER[qidOf(r.rank)] || 0 });
  }
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()]]));
}

async function wikiSearchQid(name) {
  try { const r = await jget(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(name)}&srlimit=1&format=json&origin=*`);
    const title = r.query.search[0]?.title; if (!title) return null;
    const p = await jget(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageprops&redirects=1&format=json&origin=*`);
    const pg = Object.values(p.query.pages)[0]; return pg?.pageprops?.wikibase_item ? { qid: pg.pageprops.wikibase_item, enTitle: pg.title } : null; } catch { return null; }
}

// iNaturalist: does this species exist there, how often is it seen, and near the user?
export async function inatCheck(sciName, lang, geo) {
  if (!sciName) return null;
  try {
    const t = await jget(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(sciName)}&per_page=3&locale=${lang}`);
    const tx = t.results.find((x) => norm(x.name) === norm(sciName)) || null;
    if (!tx) return { found: false };
    const res = { found: true, id: tx.id, name: tx.name, common: tx.preferred_common_name, rank: tx.rank, obs: tx.observations_count, photo: tx.default_photo?.medium_url, url: `https://www.inaturalist.org/taxa/${tx.id}`,
      status: tx.conservation_status?.status_name || null };
    if (geo) {
      const near = await jget(`https://api.inaturalist.org/v1/observations?taxon_id=${tx.id}&lat=${geo.lat}&lng=${geo.lng}&radius=100&quality_grade=research&per_page=6&order_by=observed_on`).catch(() => null);
      if (near) { res.near = near.total_results; res.nearPhotos = near.results.map((o) => ({ src: o.photos?.[0]?.url?.replace('square', 'small'), date: o.observed_on, place: o.place_guess, url: o.uri })).filter((x) => x.src); }
    }
    return res;
  } catch { return null; }
}

export function dangerByTaxa(rules, names) {
  const set = new Set(names.map(norm));
  for (const r of rules) if (r.taxa.some((tx) => set.has(norm(tx)))) return { ...r, matched: r.taxa.find((tx) => set.has(norm(tx))) };
  return null;
}

// Main: Vision result -> ranked candidates with evidence
export async function decide(web, { lang = 'en', geo = null, rules = [] } = {}) {
  const pages = web.pagesWithMatchingImages || [];
  const pageTitles = pages.map((p) => norm((p.pageTitle || '').replace(/<[^>]+>/g, ''))).filter(Boolean);
  const best = (web.bestGuessLabels || []).map((b) => b.label).filter(Boolean);
  let cands = (web.webEntities || []).filter((e) => e.description && !VAGUE.has(norm(e.description))).slice(0, 15)
    .map((e) => ({ mid: e.entityId, name: e.description, vision: e.score || 0 }));
  // best guess with no matching entity becomes a candidate too
  for (const b of best) if (!cands.some((c) => norm(c.name) === norm(b)) && !VAGUE.has(norm(b))) cands.push({ name: b, vision: 0, fromBest: true });
  if (!cands.length) return { winner: null, cands: [], pages, best, similar: (web.visuallySimilarImages || []).map((x) => x.url) };

  // link to Wikidata
  const linked = await linkEntities(cands.filter((c) => c.mid).map((c) => c.mid), lang).catch(() => ({}));
  await Promise.all(cands.map(async (c) => {
    Object.assign(c, linked[c.mid] || {});
    if (!c.qid) Object.assign(c, (await wikiSearchQid(c.name)) || {});
  }));
  cands = cands.filter((c) => c.qid);
  // merge duplicates (two names for the same thing)
  const byQ = new Map(); for (const c of cands) { const o = byQ.get(c.qid); if (o) { o.vision += c.vision; o.alias = [...(o.alias || []), c.name]; } else byQ.set(c.qid, { ...c, alias: [c.name] }); }
  cands = [...byQ.values()];

  const tree = await ancestors(cands.filter((c) => c.sci).map((c) => c.qid), lang).catch(() => ({}));
  const maxV = Math.max(...cands.map((c) => c.vision), 0.0001);
  for (const c of cands) {
    c.tree = (tree[c.qid] || []).sort((a, b) => a.rank - b.rank);
    c.ev = [];
    const v = c.vision / maxV; c.score = v; if (c.vision) c.ev.push({ k: 'vision', w: v });
    const names = [...c.alias, c.label, c.sci].filter(Boolean).map(norm);
    const hits = pageTitles.filter((t) => names.some((n) => n.length > 2 && t.includes(n))).length;
    if (hits) { const w = Math.min(1, hits / 4) * 0.8; c.score += w; c.ev.push({ k: 'pages', n: hits, w }); }
    if (best.some((b) => names.includes(norm(b)))) { c.score += 0.5; c.ev.push({ k: 'best', w: 0.5 }); }
  }
  // taxonomy agreement: a species is supported by candidates that are its own genus/family/order
  for (const c of cands) {
    const ancQ = new Set(c.tree.map((a) => a.qid));
    const supporters = cands.filter((o) => o !== c && ancQ.has(o.qid));
    if (supporters.length) { const w = Math.min(0.8, supporters.reduce((s, o) => s + o.vision / maxV, 0) * 0.5); c.score += w; c.ev.push({ k: 'tree', names: supporters.map((o) => o.label || o.name), w }); }
    // a group that contains a stronger, more precise candidate is not the answer, it is context
    c.isParentOf = cands.filter((o) => o !== c && (tree[o.qid] || []).some((a) => a.qid === c.qid)).map((o) => o.qid);
  }
  for (const c of cands) if (c.isParentOf.length) c.score *= 0.6;
  cands.sort((a, b) => b.score - a.score);
  const winner = cands[0];
  if (!winner) return { winner: null, cands: [], pages, best, similar: (web.visuallySimilarImages || []).map((x) => x.url) };

  // independent cross-checks on the winner
  const inat = winner.sci ? await inatCheck(winner.sci, lang, geo) : null;
  if (inat?.found) { winner.score += 0.3; winner.ev.push({ k: 'inat', w: 0.3, obs: inat.obs }); }
  else if (winner.sci && inat && !inat.found) winner.ev.push({ k: 'inat-miss', w: 0 });
  if (winner.enTitle) winner.ev.push({ k: 'wiki', w: 0 });

  // confidence: how much the winner stands out + how many independent checks agree
  const second = cands[1]?.score || 0;
  const margin = winner.score / (winner.score + second);
  const checks = new Set(winner.ev.filter((e) => e.w > 0).map((e) => e.k)).size; // vision, pages, best, tree, inat
  winner.confidence = Math.max(0.05, Math.min(0.98, 0.55 * margin + 0.09 * checks));
  winner.checks = checks; winner.checksMax = winner.sci ? 5 : 3;

  const danger = winner.sci ? dangerByTaxa(rules, [winner.sci, ...winner.tree.map((a) => a.name)]) : null;
  const social = pages.filter((p) => { try { return SOCIAL.test(new URL(p.url).hostname.replace(/^www\.|^m\./, '')); } catch { return false; } });
  return { winner, cands: cands.slice(0, 6), pages, social, best, inat, danger, similar: (web.visuallySimilarImages || []).map((x) => x.url).slice(0, 12) };
}
