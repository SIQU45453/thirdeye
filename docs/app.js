// ThirdEye: point the camera at something, get its name and trusted, visual info.
// Free mode: image classifier runs in the phone (Transformers.js + ONNX, no server).
// Precise mode (optional): photo is sent to Claude with the user's own API key.
// Facts: Wikipedia + Wikidata (with links). Danger: hand-checked list in data/danger.json.

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

/* ---------------- language ---------------- */
const T = {
  en: {
    hint: 'Point at an animal or object, then tap the button', precise: 'Precise mode', noCam: 'Camera not available. Pick a photo instead.',
    pickTitle: 'Not sure. Which one looks like yours?', tKey: 'Essentials', tSafe: 'Safety', tStory: 'Story', tWhere: 'Where', tPics: 'Photos', tSrc: 'Sources',
    histTitle: 'Saved on this phone', packTitle: 'Morocco travel pack', packIntro: 'Works without internet once saved. Tap a number to call.',
    packSave: 'Save pack for offline', emergency: 'Emergency numbers', dangerAnimals: 'Animals to know', settings: 'Settings',
    keyLabel: 'Claude API key (for Precise mode)', keyHelp: 'Stored only on this phone. Each precise photo is sent to Anthropic and costs about 1 to 2 US cents on your account. Get a key at console.anthropic.com.',
    aboutAi: 'Free mode: an AI (ConvNeXt, 1000 classes) runs inside your phone. Photos never leave the phone.', clear: 'Clear saved data', ok: 'OK',
    loadingAi: 'Preparing the AI on your phone', aiReady: 'AI ready, works offline', aiFail: 'AI could not load', sure: 'Sure', probably: 'Probably', notSure: 'Not sure',
    byPhone: 'Phone AI (free)', byClaude: 'Claude (precise)', agree: 'Phone AI agrees', disagree: 'Phone AI guessed', size: 'Length', weight: 'Weight', life: 'Lifespan', height: 'Height',
    status: 'Conservation', danger: 'Dangerous', caution: 'Be careful', low: 'Low risk', none: 'No danger', unknown: 'Unknown',
    whatToDo: 'If something happens', noDanger: 'Not in our danger list. Wild animals can still bite: keep your distance and do not touch.',
    objectSafe: 'This looks like an object, not an animal.', dangerAiOnly: 'This danger level is an AI estimate, not from our checked list.', checked: 'From our hand-checked danger list',
    readMore: 'Read more on Wikipedia', noStory: 'No history section found for this one.', noMap: 'No range map available.', noPics: 'No extra photos.',
    srcWiki: 'Text and photos', srcWd: 'Facts (size, status, map)', srcDanger: 'Danger levels and first aid', srcModel: 'Recognition',
    licence: 'Wikipedia text is CC BY-SA. Always check with locals or a doctor in an emergency.', saved: 'Saved on this phone', offline: 'Offline: showing saved info',
    noInfo: 'No Wikipedia article found.', needKey: 'Add your Claude API key in Settings to use Precise mode.', claudeFail: 'Precise mode failed, using phone AI',
    thinking: 'Looking…', emptyHist: 'Nothing saved yet. Every result is saved here automatically.', packSaved: 'Saved for offline ✓', packSaving: 'Saving…',
    alsoMaybe: 'Could also be', lookalikes: 'Look-alikes', cleared: 'Cleared', iucn: { LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct', DD: 'Data deficient' },
  },
  fr: {
    hint: 'Visez un animal ou un objet, puis appuyez sur le bouton', precise: 'Mode précis', noCam: 'Caméra indisponible. Choisissez une photo.',
    pickTitle: 'Pas sûr. Lequel ressemble au vôtre ?', tKey: 'Essentiel', tSafe: 'Sécurité', tStory: 'Histoire', tWhere: 'Où', tPics: 'Photos', tSrc: 'Sources',
    histTitle: 'Enregistré sur ce téléphone', packTitle: 'Pack voyage Maroc', packIntro: 'Fonctionne sans internet une fois enregistré. Touchez un numéro pour appeler.',
    packSave: 'Enregistrer pour hors-ligne', emergency: "Numéros d'urgence", dangerAnimals: 'Animaux à connaître', settings: 'Réglages',
    keyLabel: 'Clé API Claude (pour le mode précis)', keyHelp: "Gardée uniquement sur ce téléphone. Chaque photo précise est envoyée à Anthropic et coûte environ 1 à 2 centimes de dollar. Clé sur console.anthropic.com.",
    aboutAi: 'Mode gratuit : une IA (ConvNeXt, 1000 classes) tourne dans votre téléphone. Les photos ne quittent pas le téléphone.', clear: 'Effacer les données', ok: 'OK',
    loadingAi: "Préparation de l'IA sur le téléphone", aiReady: 'IA prête, fonctionne hors-ligne', aiFail: "L'IA n'a pas pu se charger", sure: 'Sûr', probably: 'Probablement', notSure: 'Pas sûr',
    byPhone: 'IA du téléphone (gratuit)', byClaude: 'Claude (précis)', agree: "L'IA du téléphone est d'accord", disagree: "L'IA du téléphone pensait", size: 'Longueur', weight: 'Poids', life: 'Durée de vie', height: 'Hauteur',
    status: 'Conservation', danger: 'Dangereux', caution: 'Prudence', low: 'Risque faible', none: 'Sans danger', unknown: 'Inconnu',
    whatToDo: 'En cas de problème', noDanger: "Absent de notre liste de dangers. Un animal sauvage peut quand même mordre : gardez vos distances.",
    objectSafe: 'Cela ressemble à un objet, pas à un animal.', dangerAiOnly: "Ce niveau de danger est une estimation de l'IA, pas de notre liste vérifiée.", checked: 'De notre liste de dangers vérifiée à la main',
    readMore: 'Lire la suite sur Wikipédia', noStory: "Pas de section historique trouvée.", noMap: 'Pas de carte de répartition.', noPics: 'Pas d\'autres photos.',
    srcWiki: 'Texte et photos', srcWd: 'Faits (taille, statut, carte)', srcDanger: 'Niveaux de danger et premiers secours', srcModel: 'Reconnaissance',
    licence: 'Texte Wikipédia sous CC BY-SA. En urgence, vérifiez toujours auprès des habitants ou d\'un médecin.', saved: 'Enregistré sur ce téléphone', offline: 'Hors-ligne : infos enregistrées',
    noInfo: 'Aucun article Wikipédia trouvé.', needKey: 'Ajoutez votre clé API Claude dans Réglages pour le mode précis.', claudeFail: "Mode précis en échec, IA du téléphone utilisée",
    thinking: 'Analyse…', emptyHist: 'Rien encore. Chaque résultat est enregistré ici automatiquement.', packSaved: 'Enregistré hors-ligne ✓', packSaving: 'Enregistrement…',
    alsoMaybe: 'Peut-être aussi', lookalikes: 'Espèces ressemblantes', cleared: 'Effacé', iucn: { LC: 'Préoccupation mineure', NT: 'Quasi menacé', VU: 'Vulnérable', EN: 'En danger', CR: 'En danger critique', EW: "Éteint à l'état sauvage", EX: 'Éteint', DD: 'Données insuffisantes' },
  },
};
let lang = store.get('te_lang', (navigator.language || 'en').startsWith('fr') ? 'fr' : 'en');
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
function applyLang() {
  document.documentElement.lang = lang;
  $('#langBtn').textContent = lang.toUpperCase();
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
}

/* ---------------- navigation ---------------- */
let stack = ['cam'];
function show(id, push = true) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  if (push && stack.at(-1) !== id) { stack.push(id); history.pushState({ id }, ''); }
  if (id === 'cam') startCamera(); else stopCamera();
}
window.addEventListener('popstate', () => { if (stack.length > 1) stack.pop(); show(stack.at(-1) || 'cam', false); });
$$('[data-back]').forEach((b) => b.addEventListener('click', () => history.back()));
function toast(msg, ms = 2600) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), ms); }

/* ---------------- camera ---------------- */
let streamObj = null;
async function startCamera() {
  if (streamObj) return;
  try {
    streamObj = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
    $('#video').srcObject = streamObj; $('#camFallback').classList.add('hidden');
  } catch { $('#camFallback').classList.remove('hidden'); }
}
function stopCamera() { if (streamObj) { streamObj.getTracks().forEach((tr) => tr.stop()); streamObj = null; } }
function grabFrame() {
  const v = $('#video'); if (!streamObj || !v.videoWidth) return null;
  const c = $('#grab'); const s = Math.min(v.videoWidth, v.videoHeight); // square crop from the centre (what the reticle shows)
  c.width = c.height = Math.min(s, 1024);
  c.getContext('2d').drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}
function fileToDataURL(file) {
  return new Promise((ok, bad) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = bad; img.src = url;
  });
}
function thumb(dataUrl, size = 160) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(img.width, img.height); c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size); ok(c.toDataURL('image/jpeg', 0.7)); };
    img.onerror = () => ok(''); img.src = dataUrl;
  });
}

/* ---------------- phone AI (free, offline) ---------------- */
let classifier = null, classifierP = null, labels = null;
async function loadClassifier() {
  if (classifierP) return classifierP;
  classifierP = (async () => {
    const status = $('#aiStatus');
    status.textContent = t('loadingAi') + '…';
    const tf = await import('./vendor/transformers.min.js');
    tf.env.allowRemoteModels = false; tf.env.allowLocalModels = true;
    tf.env.localModelPath = new URL('./models/', location.href).href;
    tf.env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', location.href).href;
    tf.env.backends.onnx.wasm.numThreads = 1; // no cross-origin isolation needed (keeps Wikipedia images working)
    const files = {};
    const pipe = await tf.pipeline('image-classification', 'convnext-tiny-224', {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total];
          const [l, tot] = Object.values(files).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
          status.textContent = `${t('loadingAi')} ${Math.round((l / tot) * 100)}%`; }
      },
    });
    labels = await (await fetch('./models/convnext-tiny-224/config.json')).json().then((c) => c.id2label);
    classifier = pipe; status.textContent = '✓ ' + t('aiReady');
    return pipe;
  })().catch((e) => { classifierP = null; $('#aiStatus').textContent = '⚠ ' + t('aiFail') + ': ' + (e?.message || e); throw e; });
  return classifierP;
}
const labelToIdx = (lab) => { for (const k in labels) if (labels[k] === lab) return +k; return -1; };
async function classify(dataUrl) {
  const pipe = await loadClassifier();
  const out = await pipe(dataUrl, { top_k: 5 });
  return out.map((o) => ({ idx: labelToIdx(o.label), label: o.label, score: o.score }));
}

// ImageNet label -> Wikipedia title (English). Binomial names first, then fixes for ambiguous names.
const TITLE_FIX = {
  cock: 'Rooster', hen: 'Chicken', kite: 'Black kite', 'water ouzel': 'Dipper', eft: 'Newt', 'American chameleon': 'Carolina anole', whiptail: 'Whiptail lizard',
  agama: 'Agama (lizard)', drake: 'Mallard', tusker: 'Elephant', jay: 'Eurasian jay', robin: 'American robin', crane: 'Crane (bird)', 'king snake': 'Kingsnake',
  'green snake': 'Smooth green snake', 'water snake': 'Nerodia', 'vine snake': 'Oxybelis', 'night snake': 'Hypsiglena', harvestman: 'Opiliones', 'garden spider': 'Araneus diadematus',
  'barn spider': 'Araneus cavaticus', 'black and gold garden spider': 'Argiope aurantia', 'wolf spider': 'Wolf spider', isopod: 'Isopoda', conch: 'Conch', tabby: 'Tabby cat',
  'tiger cat': 'Tabby cat', 'Egyptian cat': 'Egyptian Mau', hog: 'Domestic pig', ox: 'Cattle', sorrel: 'Horse', admiral: 'Red admiral', ringlet: 'Aphantopus hyperantus', lycaenid: 'Lycaenidae',
  'Madagascar cat': 'Ring-tailed lemur', titi: 'Titi', patas: 'Patas monkey', barracouta: 'Snoek', coho: 'Coho salmon', 'rock beauty': 'Rock beauty', gar: 'Gar', puffer: 'Pufferfish',
  'sea slug': 'Nudibranch', 'chambered nautilus': 'Nautilus pompilius', bustard: 'Bustard', limpkin: 'Limpkin', 'European gallinule': 'Western swamphen', 'little blue heron': 'Little blue heron',
  'American egret': 'Great egret', bittern: 'Bittern', 'ruddy turnstone': 'Ruddy turnstone', 'red-backed sandpiper': 'Dunlin', redshank: 'Common redshank', dowitcher: 'Dowitcher',
  bee: 'Honey bee', fly: 'Housefly', ant: 'Ant', cricket: 'Cricket (insect)', 'walking stick': 'Phasmatodea', leafhopper: 'Leafhopper', 'ground beetle': 'Ground beetle',
  'leaf beetle': 'Leaf beetle', 'tiger beetle': 'Tiger beetle', mink: 'American mink', polecat: 'European polecat', badger: 'European badger', 'wood rabbit': 'Cottontail rabbit',
  hare: 'Hare', Angora: 'Angora rabbit', 'fox squirrel': 'Fox squirrel', guenon: 'Guenon', langur: 'Gray langur', colobus: 'Colobus', capuchin: 'Capuchin monkey', 'howler monkey': 'Howler monkey',
  'spider monkey': 'Spider monkey', 'squirrel monkey': 'Squirrel monkey', marmoset: 'Marmoset', baboon: 'Baboon', macaque: 'Macaque', 'lesser panda': 'Red panda', 'Arabian camel': 'Dromedary',
  'African hunting dog': 'African wild dog', 'ice bear': 'Polar bear', 'timber wolf': 'Wolf', 'white wolf': 'Arctic wolf', 'grey fox': 'Gray fox', 'African grey': 'Grey parrot',
  'tree frog': 'Tree frog', bullfrog: 'American bullfrog', 'tailed frog': 'Tailed frog', 'mud turtle': 'Mud turtle', terrapin: 'Terrapin', 'box turtle': 'Box turtle', loggerhead: 'Loggerhead sea turtle',
  'great grey owl': 'Great grey owl', 'European fire salamander': 'Fire salamander', 'common newt': 'Smooth newt', 'spotted salamander': 'Spotted salamander', 'banded gecko': 'Coleonyx variegatus',
  'common iguana': 'Green iguana', 'green lizard': 'Lacerta viridis', 'alligator lizard': 'Alligator lizard', 'ringneck snake': 'Ring-necked snake', 'hognose snake': 'Hognose snake',
  'garter snake': 'Garter snake', 'thunder snake': 'Carphophis amoenus', 'Indian cobra': 'Indian cobra', diamondback: 'Eastern diamondback rattlesnake', 'sea snake': 'Sea snake',
  'horned viper': 'Cerastes cerastes', sidewinder: 'Crotalus cerastes', 'rock python': 'African rock python', 'boa constrictor': 'Boa constrictor', 'green mamba': 'Eastern green mamba',
  scorpion: 'Scorpion', tarantula: 'Tarantula', 'black widow': 'Latrodectus', tick: 'Tick', centipede: 'Centipede', jellyfish: 'Jellyfish', 'sea anemone': 'Sea anemone',
  'tiger shark': 'Tiger shark', hammerhead: 'Hammerhead shark', 'electric ray': 'Electric ray', stingray: 'Stingray', 'Dungeness crab': 'Dungeness crab', 'rock crab': 'Cancer irroratus',
  'king crab': 'King crab', 'American lobster': 'American lobster', 'spiny lobster': 'Spiny lobster', crayfish: 'Crayfish', 'hermit crab': 'Hermit crab', 'killer whale': 'Orca', 'grey whale': 'Gray whale',
  'sea lion': 'Sea lion', 'Indian elephant': 'Indian elephant', 'African elephant': 'African bush elephant', 'water buffalo': 'Water buffalo', bison: 'American bison', ram: 'Sheep', bighorn: 'Bighorn sheep',
  ibex: 'Alpine ibex', hartebeest: 'Hartebeest', impala: 'Impala', gazelle: 'Gazelle', llama: 'Llama', weasel: 'Weasel', otter: 'Otter', skunk: 'Skunk', armadillo: 'Armadillo',
  'three-toed sloth': 'Three-toed sloth', orangutan: 'Orangutan', gorilla: 'Gorilla', chimpanzee: 'Chimpanzee', gibbon: 'Gibbon', siamang: 'Siamang', 'proboscis monkey': 'Proboscis monkey',
  indri: 'Indri', 'giant panda': 'Giant panda', eel: 'Eel', 'anemone fish': 'Amphiprioninae', sturgeon: 'Sturgeon', lionfish: 'Pterois', goldfish: 'Goldfish', tench: 'Tench',
  'great white shark': 'Great white shark', mouse: 'Computer mouse', monitor: 'Computer monitor', 'cellular telephone': 'Mobile phone', notebook: 'Laptop', 'desktop computer': 'Desktop computer',
  'water bottle': 'Water bottle', 'pop bottle': 'Bottle', 'beer bottle': 'Beer bottle', 'wine bottle': 'Wine bottle', mask: 'Mask', 'sports car': 'Sports car', cab: 'Taxi', 'mobile home': 'Mobile home',
};
function labelToTitle(label) {
  const parts = label.split(',').map((s) => s.trim());
  if (TITLE_FIX[parts[0]]) return TITLE_FIX[parts[0]];
  const bin = parts.find((p) => /^[A-Z][a-z]+ [a-z]+$/.test(p));
  if (bin) return bin;
  return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
}
const cap1 = (x) => x ? x.charAt(0).toUpperCase() + x.slice(1) : x;
const prettyLabel = (label) => cap1(label.split(',')[0].trim());
const isAnimalIdx = (i) => i >= 0 && i <= 397;

/* ---------------- precise mode (Claude, user's own key) ---------------- */
const CLAUDE_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    identifiable: { type: 'boolean' },
    common_name: { type: 'string' },
    scientific_name: { type: 'string' },
    wikipedia_title_en: { type: 'string' },
    category: { type: 'string', enum: ['animal', 'plant', 'fungus', 'object', 'food', 'place', 'person', 'other'] },
    confidence: { type: 'integer' },
    danger_level: { type: 'string', enum: ['danger', 'caution', 'low', 'none', 'unknown'] },
    danger_reason: { type: 'string' },
    look_alikes: { type: 'array', items: { type: 'string' } },
  },
  required: ['identifiable', 'common_name', 'scientific_name', 'wikipedia_title_en', 'category', 'confidence', 'danger_level', 'danger_reason', 'look_alikes'],
};
async function askClaude(dataUrl, phoneGuesses) {
  const key = store.get('te_key', '');
  if (!key) throw new Error('nokey');
  const { Anthropic } = await import('./vendor/anthropic-sdk.mjs');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const req = {
    model: 'claude-opus-5-5', max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: CLAUDE_SCHEMA } },
    system: 'You identify the main subject of a phone photo for a traveler app. Be precise (species level for animals and plants when visible) and honest: if the photo is unclear, lower confidence (0-100) and list look-alikes, never invent. wikipedia_title_en must be the exact English Wikipedia article title. danger_level is general guidance for a person meeting it (bites, stings, venom, poison when eaten); use "unknown" if you cannot tell. Answer danger_reason in ' + (lang === 'fr' ? 'French' : 'English') + ', one or two short sentences.',
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: dataUrl.split(',')[1] } },
      { type: 'text', text: 'Identify the main subject. An on-device classifier guessed: ' + phoneGuesses.map((g) => `${prettyLabel(g.label)} (${Math.round(g.score * 100)}%)`).join(', ') + '. It may be wrong.' },
    ] }],
  };
  let msg;
  try { msg = await client.beta.messages.create({ ...req, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }); }
  catch (e) { if (e?.status === 400) msg = await client.messages.create(req); else throw e; }
  if (msg.stop_reason === 'refusal') throw new Error('refused');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

/* ---------------- facts: Wikipedia + Wikidata ---------------- */
const WD_UNITS = { Q11570: 'kg', Q41803: 'g', Q11573: 'm', Q174728: 'cm', Q174789: 'mm', Q577: 'yr', Q573: 'days', Q11574: 's', Q100995: 'lb', Q218593: 'in', Q3710: 'ft', Q828224: 'km' };
const IUCN = { Q211005: 'LC', Q719675: 'NT', Q278113: 'VU', Q11394: 'EN', Q219127: 'CR', Q239509: 'EW', Q237350: 'EX', Q3245245: 'DD' };
const IUCN_COLOR = { LC: '#3ddc84', NT: '#b5e04a', VU: '#ffd23d', EN: '#ffae3d', CR: '#ff4d5e', EW: '#a855f7', EX: '#6b7280', DD: '#8b93a7' };
const jget = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); };
const wikiRest = (l, title, path = 'summary') => `https://${l}.wikipedia.org/api/rest_v1/page/${path}/${encodeURIComponent(title.replace(/ /g, '_'))}`;
async function summary(l, title) {
  try { const s = await jget(wikiRest(l, title)); if (s.type === 'disambiguation') return null; return s; } catch { return null; }
}
async function searchTitle(l, q) {
  try { const r = await jget(`https://${l}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json&origin=*`); return r.query.search[0]?.title; } catch { return null; }
}
function claimVal(claims, p) { const c = claims?.[p]?.find((x) => x.rank === 'preferred') || claims?.[p]?.[0]; return c?.mainsnak?.datavalue?.value; }
function qty(claims, p) {
  const v = claimVal(claims, p); if (!v || !v.amount) return null;
  const u = WD_UNITS[(v.unit || '').split('/').pop()] || '';
  const n = Math.abs(parseFloat(v.amount)); return `${n.toLocaleString(lang)} ${u}`.trim();
}
function sections(text, re) {
  // plain-text extract uses "== Heading ==" lines
  const out = []; const parts = text.split(/\n(={2,3}) ([^=\n]+?) \1\n/);
  for (let i = 1; i < parts.length; i += 3) {
    const head = parts[i + 1].trim(); const body = (parts[i + 2] || '').trim();
    if (re.test(head) && body.length > 80) out.push({ head, body: body.length > 900 ? body.slice(0, 900).replace(/\s+\S*$/, '') + '…' : body });
  }
  return out;
}
const STORY_RE = { en: /relationship with humans|human|culture|history|mytholog|folklore|domesticat|symbol|religion|in art|etymology|uses/i, fr: /histoire|culture|mytholog|homme|humain|symbol|domestication|religion|étymologie|art|légende|utilisation/i };
const WHERE_RE = { en: /distribution|habitat|range|ecology/i, fr: /répartition|habitat|distribution|écologie|aire/i };
const DANGER_RE = { en: /venom|toxic|bite|sting|danger|attack|poison/i, fr: /venin|toxi|morsure|piqûre|danger|attaque|poison/i };

async function loadInfo(enTitle) {
  let s = await summary('en', enTitle);
  if (!s) { const alt = await searchTitle('en', enTitle); if (alt) s = await summary('en', alt); }
  if (!s) return null;
  const qid = s.wikibase_item; let claims = {}, frTitle = null;
  if (qid) {
    try { const wd = await jget(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims|sitelinks&format=json&origin=*`);
      claims = wd.entities[qid].claims || {}; frTitle = wd.entities[qid].sitelinks?.frwiki?.title || null; } catch {}
  }
  const texts = {};
  const pages = { en: s };
  if (frTitle) { const f = await summary('fr', frTitle); if (f) pages.fr = f; }
  for (const l of Object.keys(pages)) {
    try { const r = await jget(`https://${l}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(pages[l].title)}&format=json&origin=*`);
      texts[l] = Object.values(r.query.pages)[0].extract || ''; } catch { texts[l] = ''; }
  }
  let gallery = [];
  try { const m = await jget(wikiRest('en', s.title, 'media-list'));
    gallery = m.items.filter((i) => i.type === 'image' && i.srcset?.length && !/\.svg/i.test(i.title)).slice(0, 8).map((i) => ({ src: 'https:' + i.srcset[0].src, title: i.title })); } catch {}
  const iucn = IUCN[claimVal(claims, 'P141')?.id];
  const rangeMap = claimVal(claims, 'P181');
  const data = {
    enTitle: s.title, qid,
    page: Object.fromEntries(Object.entries(pages).map(([l, p]) => [l, {
      title: p.title, desc: p.description || '', extract: p.extract || '', url: p.content_urls?.mobile?.page || p.content_urls?.desktop?.page,
      story: sections(texts[l] || '', STORY_RE[l]).slice(0, 3), where: sections(texts[l] || '', WHERE_RE[l]).slice(0, 2), dangerTxt: sections(texts[l] || '', DANGER_RE[l]).slice(0, 1),
    }])),
    image: s.originalimage?.source || s.thumbnail?.source || '', thumbImg: s.thumbnail?.source || '',
    sci: typeof claimVal(claims, 'P225') === 'string' ? claimVal(claims, 'P225') : '',
    facts: { size: qty(claims, 'P2043'), weight: qty(claims, 'P2067'), life: qty(claims, 'P2250'), height: qty(claims, 'P2048') },
    iucn, rangeMap: typeof rangeMap === 'string' ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(rangeMap)}?width=640` : null,
    gallery,
  };
  return data;
}

/* ---------------- danger list ---------------- */
let DANGER = null;
const dangerP = fetch('./data/danger.json').then((r) => r.json()).then((d) => (DANGER = d)).catch(() => (DANGER = { classes: {}, firstAid: {} }));

/* ---------------- identify flow ---------------- */
let current = null; // { photo, thumb, guesses, claude, choice, info, danger }
async function identify(dataUrl) {
  document.body.classList.add('scanning');
  current = { id: Date.now(), photo: dataUrl, thumb: await thumb(dataUrl), guesses: [], claude: null };
  resetResult(dataUrl);
  show('res');
  $('#resName').textContent = t('thinking');
  let guesses = [];
  try { guesses = await classify(dataUrl); } catch (e) { toast(t('aiFail')); }
  current.guesses = guesses;
  const wantPrecise = $('#preciseChk').checked;
  if (wantPrecise) {
    try { current.claude = await askClaude(dataUrl, guesses); }
    catch (e) { toast(e.message === 'nokey' ? t('needKey') : t('claudeFail') + (e.message ? ` (${e.message.slice(0, 60)})` : ''), 4000); }
  }
  document.body.classList.remove('scanning');
  await dangerP;
  const c = current.claude;
  if (c && c.identifiable && c.wikipedia_title_en) {
    await choose({ source: 'claude', title: c.wikipedia_title_en, name: c.common_name, score: (c.confidence || 0) / 100 });
  } else if (guesses.length) {
    const g = guesses[0];
    await choose({ source: 'phone', idx: g.idx, title: labelToTitle(g.label), name: prettyLabel(g.label), score: g.score });
  } else {
    $('#resName').textContent = t('aiFail');
  }
}

async function choose(choice) {
  current.choice = choice;
  renderTrust();
  $('#resName').textContent = choice.name;
  const info = await loadInfo(choice.title).catch(() => null);
  current.info = info;
  current.danger = dangerFor(choice);
  renderResult();
  saveHistory();
}

function dangerFor(choice) {
  if (choice.source === 'phone' && isAnimalIdx(choice.idx)) {
    const d = DANGER.classes[String(choice.idx)];
    return d ? { ...d, checked: true } : { level: 'unknown', why: { en: t('noDanger'), fr: T.fr.noDanger }, checked: true, nolist: true };
  }
  if (choice.source === 'phone') return { level: 'none', object: true };
  // Claude choice: if the phone AI's top guess is the same animal, prefer the checked list
  const g = current.guesses.find((x) => isAnimalIdx(x.idx) && labelToTitle(x.label).toLowerCase() === choice.title.toLowerCase());
  if (g && DANGER.classes[String(g.idx)]) return { ...DANGER.classes[String(g.idx)], checked: true };
  const c = current.claude;
  if (c?.category !== 'animal' && c?.category !== 'plant' && c?.category !== 'fungus') return { level: c?.danger_level || 'none', object: c?.danger_level === 'none', why: { [lang]: c?.danger_reason }, ai: true };
  return { level: c?.danger_level || 'unknown', why: { [lang]: c?.danger_reason }, ai: true };
}

/* ---------------- rendering ---------------- */
function resetResult(photo) {
  $('#userPhoto').src = photo; $('#heroImg').removeAttribute('src'); $('#heroBg').style.backgroundImage = `url(${photo})`;
  $('#dangerBadge').textContent = ''; $('#dangerBadge').className = 'badge'; $('#resSci').textContent = '';
  $('#pick').classList.add('hidden'); $('#ringTxt').textContent = '–'; $('#ringFg').style.strokeDasharray = '0 100'; $('#sureTxt').textContent = '…'; $('#sureWho').textContent = '';
  $$('.card').forEach((c) => (c.innerHTML = '<div class="skel"></div>'));
  selectTab('t-key', false);
}
function sureWord(score) { return score >= 0.6 ? t('sure') : score >= 0.3 ? t('probably') : t('notSure'); }
function renderTrust() {
  const ch = current.choice; const pct = Math.round(ch.score * 100);
  $('#ringTxt').textContent = pct + '%';
  $('#ringFg').style.strokeDasharray = `${pct} 100`;
  $('#ringFg').style.stroke = ch.score >= 0.6 ? 'var(--grn)' : ch.score >= 0.3 ? 'var(--org)' : 'var(--red)';
  $('#sureTxt').textContent = sureWord(ch.score);
  let who = ch.source === 'claude' ? t('byClaude') : t('byPhone');
  if (ch.source === 'claude' && current.guesses[0]) {
    const g = current.guesses[0]; const same = labelToTitle(g.label).toLowerCase() === ch.title.toLowerCase();
    who += ' · ' + (same ? t('agree') : `${t('disagree')} « ${prettyLabel(g.label)} »`);
  }
  $('#sureWho').textContent = who;
  // low confidence: let the user compare
  const showPick = ch.source === 'phone' ? current.guesses[0]?.score < 0.6 : (current.claude?.confidence ?? 100) < 60;
  if (showPick) renderPick(); else $('#pick').classList.add('hidden');
}
async function renderPick() {
  const opts = current.choice.source === 'claude'
    ? [{ source: 'claude', title: current.claude.wikipedia_title_en, name: current.claude.common_name, score: current.claude.confidence / 100 }, ...(current.claude.look_alikes || []).slice(0, 2).map((n) => ({ source: 'claude-alt', title: n, name: n, score: 0 }))]
    : current.guesses.slice(0, 3).map((g) => ({ source: 'phone', idx: g.idx, title: labelToTitle(g.label), name: prettyLabel(g.label), score: g.score }));
  const grid = $('#pickGrid'); $('#pick').classList.remove('hidden');
  grid.innerHTML = opts.map((o, i) => `<button data-i="${i}" class="${o.title === current.choice.title ? 'on' : ''}"><img alt=""><span>${esc(o.name)}${o.score ? ` <em>${Math.round(o.score * 100)}%</em>` : ''}</span></button>`).join('');
  grid.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    const o = opts[+b.dataset.i]; if (o.source === 'claude-alt') o.source = 'claude';
    grid.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    resetCards(); choose(o);
  }));
  opts.forEach(async (o, i) => { const s = await summary('en', o.title); const img = grid.querySelector(`[data-i="${i}"] img`); if (s?.thumbnail && img) img.src = s.thumbnail.source; });
}
function resetCards() { $$('.card').forEach((c) => (c.innerHTML = '<div class="skel"></div>')); $('#heroImg').removeAttribute('src'); }

function renderResult() {
  const { info, danger, choice } = current;
  const P = info ? (info.page[lang] || info.page.en) : null;
  // hero
  if (info?.image) { $('#heroImg').src = info.image; $('#heroBg').style.backgroundImage = `url(${info.image})`; }
  $('#resName').textContent = P?.title && lang === 'fr' ? P.title : choice.name;
  $('#resSci').textContent = info?.sci || current.claude?.scientific_name || P?.desc || '';
  const b = $('#dangerBadge'); b.className = 'badge lv-' + danger.level;
  b.textContent = danger.object ? '' : ({ danger: '⚠ ', caution: '! ', low: '✓ ', none: '✓ ', unknown: '? ' }[danger.level] + t(danger.level));

  // essentials
  const f = info?.facts || {};
  const factHtml = [['size', f.size], ['weight', f.weight], ['height', f.height], ['life', f.life]].filter((x) => x[1])
    .map(([k, v]) => `<div class="fact"><small>${t(k)}</small><b>${esc(v)}</b></div>`).join('');
  const iucnHtml = info?.iucn ? `<div class="fact"><small>${t('status')} (IUCN)</small><b><span class="iucn" style="background:${IUCN_COLOR[info.iucn]};color:#05070d">${info.iucn}</span> ${esc(t('iucn')[info.iucn])}</b></div>` : '';
  const alts = choice.source === 'phone' ? current.guesses.slice(1, 4).filter((g) => g.score > 0.05) : (current.claude?.look_alikes || []).map((n) => ({ label: n }));
  $('#t-key').innerHTML = P ? `
    <h3>${esc(P.desc || t('tKey'))}</h3>
    <p class="lead">${esc(P.extract)}</p>
    ${factHtml || iucnHtml ? `<div class="facts">${iucnHtml}${factHtml}</div>` : ''}
    ${alts.length ? `<p class="muted small">${choice.source === 'phone' ? t('alsoMaybe') : t('lookalikes')}: ${alts.map((g) => esc(prettyLabel(g.label)) + (g.score ? ` (${Math.round(g.score * 100)}%)` : '')).join(', ')}</p>` : ''}
    <a class="more" href="${esc(P.url)}" target="_blank" rel="noopener">${t('readMore')} ↗</a>`
    : `<p>${t('noInfo')}</p>`;

  // safety
  const aidKey = danger.aid; const aid = aidKey && DANGER.firstAid[aidKey]?.[lang];
  const why = danger.why?.[lang] || danger.why?.en || '';
  const calls = (danger.level === 'danger' || danger.level === 'caution') ? `<div class="call"><a href="tel:15">📞 15</a><a href="tel:112">📞 112</a>${aidKey === 'scorpion' || aidKey === 'snake' ? '<a href="tel:0801000180">☠ 0801 000 180</a>' : ''}</div>` : '';
  $('#t-safe').innerHTML = danger.object ? `<div class="safety lv-none"><div class="big">✓</div><p>${t('objectSafe')}</p></div>` : `
    <div class="safety lv-${danger.level}"><div class="big">${t(danger.level)}</div><p>${esc(why)}</p>
      <small class="muted">${danger.ai ? '🤖 ' + t('dangerAiOnly') : '✔ ' + t('checked')}</small></div>
    ${aid ? `<div class="aid"><h3>${t('whatToDo')}</h3><p>${esc(aid)}</p>${calls}</div>` : calls}
    ${P?.dangerTxt?.[0] ? `<div class="story-sec"><h4>${esc(P.dangerTxt[0].head)}</h4><p>${esc(P.dangerTxt[0].body)}</p></div>` : ''}`;

  // story
  $('#t-story').innerHTML = P?.story?.length ? P.story.map((s) => `<div class="story-sec"><h4>${esc(s.head)}</h4><p>${esc(s.body)}</p></div>`).join('') + `<a class="more" href="${esc(P.url)}" target="_blank" rel="noopener">${t('readMore')} ↗</a>` : `<p class="muted">${t('noStory')}</p>`;
  // where
  $('#t-where').innerHTML = (info?.rangeMap ? `<img class="map" src="${esc(info.rangeMap)}" alt="range map" loading="lazy">` : '') +
    (P?.where?.length ? P.where.map((s) => `<div class="story-sec"><h4>${esc(s.head)}</h4><p>${esc(s.body)}</p></div>`).join('') : '') ||
    `<p class="muted">${t('noMap')}</p>`;
  // photos
  $('#t-pics').innerHTML = info?.gallery?.length ? `<div class="gallery">${info.gallery.map((g) => `<a href="https://commons.wikimedia.org/wiki/${encodeURIComponent(g.title)}" target="_blank" rel="noopener"><img src="${esc(g.src)}" alt="" loading="lazy"></a>`).join('')}</div>` : `<p class="muted">${t('noPics')}</p>`;
  // sources
  const model = choice.source === 'claude' ? 'Claude (Anthropic), ' + t('byClaude') : 'ConvNeXt-tiny (ImageNet-1k), ' + t('byPhone');
  $('#t-src').innerHTML = `<ul class="src">
    <li><small>${t('srcModel')}</small>${esc(model)} · ${Math.round(choice.score * 100)}%</li>
    ${P ? `<li><small>${t('srcWiki')}</small><a href="${esc(P.url)}" target="_blank" rel="noopener">Wikipedia: ${esc(P.title)}</a></li>` : ''}
    ${info?.qid ? `<li><small>${t('srcWd')}</small><a href="https://www.wikidata.org/wiki/${info.qid}" target="_blank" rel="noopener">Wikidata ${info.qid}</a></li>` : ''}
    <li><small>${t('srcDanger')}</small>${danger.ai ? '🤖 Claude' : 'ThirdEye list, ' + esc(DANGER.reviewed || '')}</li>
  </ul><p class="muted small" style="margin-top:12px">${t('licence')}</p>`;
}

/* tabs <-> swipe cards */
function selectTab(id, scroll = true) {
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
  const card = $('#' + id); if (scroll && card) $('#cards').scrollTo({ left: card.offsetLeft - $('#cards').offsetLeft, behavior: 'smooth' });
  $('#tabs [data-tab="' + id + '"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
$$('#tabs button').forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.tab)));
$('#cards').addEventListener('scroll', () => {
  clearTimeout(selectTab._t); selectTab._t = setTimeout(() => {
    const c = $('#cards'); const i = Math.round(c.scrollLeft / c.clientWidth); const card = c.children[i]; if (card) selectTab(card.id, false);
  }, 80);
});

/* 3D tilt: finger/mouse, and phone tilt */
const heroCard = $('#heroCard');
function tilt(x, y) { heroCard.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`; heroCard.style.setProperty('--sx', `${50 + x * 50}%`); heroCard.style.setProperty('--sy', `${50 + y * 50}%`); }
heroCard.addEventListener('pointermove', (e) => { const r = heroCard.getBoundingClientRect(); tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); });
heroCard.addEventListener('pointerleave', () => tilt(0, 0));
window.addEventListener('deviceorientation', (e) => {
  if (!$('#res').classList.contains('active') || e.gamma == null) return;
  tilt(Math.max(-1, Math.min(1, e.gamma / 30)) * 0.5, Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * 0.5);
});

/* ---------------- history (saved on the phone) ---------------- */
function saveHistory() {
  if (!current?.choice) return;
  const h = store.get('te_hist', []).filter((x) => x.id !== current.id);
  const { photo, ...rest } = current; // keep the small thumbnail, not the full photo
  h.unshift({ ...rest, ts: Date.now() });
  while (h.length > 60 || (!store.set('te_hist', h) && h.length > 1)) h.pop();
}
function openSaved(item) {
  current = { ...item, photo: item.thumb };
  resetResult(item.thumb); show('res'); renderTrust(); renderResult();
  if (!navigator.onLine) toast(t('offline'));
}
function renderHistory() {
  const h = store.get('te_hist', []);
  $('#histList').innerHTML = h.length ? h.map((x, i) => `<button class="row" data-i="${i}"><img src="${esc(x.thumb)}" alt=""><div><b>${esc(x.info?.page?.[lang]?.title && lang === 'fr' ? x.info.page.fr.title : x.choice.name)}</b><small>${new Date(x.ts).toLocaleString(lang)} · ${Math.round(x.choice.score * 100)}%</small></div><span class="dot" style="background:var(--${({ danger: 'red', caution: 'org', low: 'grn', none: 'grn' })[x.danger?.level] || 'gry'})"></span></button>`).join('') : `<p class="muted" style="padding:20px">${t('emptyHist')}</p>`;
  $$('#histList .row').forEach((r) => r.addEventListener('click', () => openSaved(h[+r.dataset.i])));
}

/* ---------------- Morocco travel pack ---------------- */
let PACK = null;
async function renderPack() {
  PACK = PACK || await fetch('./data/morocco.json').then((r) => r.json());
  await dangerP;
  $('#emList').innerHTML = PACK.emergency.map((e) => `<a class="em" href="tel:${e.n.replace(/\s/g, '')}"><b>${esc(e.n)}</b><small>${esc(e[lang])}</small></a>`).join('');
  const thumbs = store.get('te_packthumbs', {});
  $('#packList').innerHTML = PACK.animals.map((a, i) => `<button class="row" data-i="${i}"><img alt="" src="${esc(thumbs[a.title] || '')}"><div><b>${esc(a[lang])}</b><small>${esc(a.why[lang])}</small></div><span class="dot" style="background:var(--${a.level === 'danger' ? 'red' : 'org'})"></span></button>`).join('');
  $$('#packList .row').forEach((r) => r.addEventListener('click', () => openPackAnimal(PACK.animals[+r.dataset.i])));
  $('#packState').textContent = store.get('te_packsaved', false) ? t('packSaved') : '';
  PACK.animals.forEach(async (a, i) => { if (thumbs[a.title]) return; const s = await summary('en', a.title); if (s?.thumbnail) { thumbs[a.title] = s.thumbnail.source; store.set('te_packthumbs', thumbs); const img = $(`#packList [data-i="${i}"] img`); if (img) img.src = s.thumbnail.source; } });
}
async function openPackAnimal(a) {
  const thumbs = store.get('te_packthumbs', {});
  current = { id: 'pack-' + a.title, thumb: thumbs[a.title] || '', guesses: [], claude: null, photo: thumbs[a.title] || '' };
  resetResult(current.photo); $('#userPhoto').classList.add('hidden'); show('res');
  current.choice = { source: 'pack', title: a.title, name: a[lang], score: 1 };
  renderTrust(); $('#sureTxt').textContent = t('dangerAnimals'); $('#sureWho').textContent = t('checked');
  $('#ringTxt').textContent = '✓';
  current.danger = { level: a.level, why: a.why, aid: a.aid, checked: true };
  current.info = await loadInfo(a.title).catch(() => null);
  renderResult();
  $('#resName').textContent = a[lang];
}
$('#packSave').addEventListener('click', async () => {
  $('#packState').textContent = t('packSaving');
  // loading each page once puts it in the offline cache (service worker)
  for (const a of PACK.animals) { const info = await loadInfo(a.title).catch(() => null); if (info?.image) await fetch(info.image, { mode: 'no-cors' }).catch(() => {}); if (info?.rangeMap) await fetch(info.rangeMap, { mode: 'no-cors' }).catch(() => {}); }
  store.set('te_packsaved', true); $('#packState').textContent = t('packSaved');
});

/* ---------------- wiring ---------------- */
$('#shutter').addEventListener('click', () => { const f = grabFrame(); if (f) identify(f); else $('#fileIn').click(); });
$('#fileIn').addEventListener('change', async (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) identify(await fileToDataURL(file)); });
$('#histBtn').addEventListener('click', () => { renderHistory(); show('hist'); });
$('#packBtn').addEventListener('click', () => { renderPack(); show('pack'); });
$('#saveBtn').addEventListener('click', () => toast(t('saved') + ' ✓'));
$('#langBtn').addEventListener('click', () => { lang = lang === 'en' ? 'fr' : 'en'; store.set('te_lang', lang); applyLang(); });
$('#preciseChk').checked = store.get('te_precise', false);
$('#preciseChk').addEventListener('change', (e) => { store.set('te_precise', e.target.checked); if (e.target.checked && !store.get('te_key', '')) { toast(t('needKey')); $('#setBtn').click(); } });
$('#setBtn').addEventListener('click', () => { $('#keyIn').value = store.get('te_key', ''); $('#setDlg').showModal(); });
$('#setDlg').addEventListener('close', () => {
  const v = $('#setDlg').returnValue;
  if (v === 'clear') { ['te_hist', 'te_packthumbs', 'te_packsaved'].forEach((k) => localStorage.removeItem(k)); caches?.delete?.('te-wiki'); toast(t('cleared')); }
  store.set('te_key', $('#keyIn').value.trim());
});
document.addEventListener('click', (e) => { if (e.target.closest('#shutter,#fileIn')) $('#userPhoto').classList.remove('hidden'); }, true);

applyLang();
history.replaceState({ id: 'cam' }, '');
startCamera();
loadClassifier().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
window.__te = { identify, classify, loadInfo, labelToTitle }; // for testing
