// ThirdEye: point the camera at something, get its name and trusted, visual info.
// Free mode: image classifier runs in the phone (Transformers.js + ONNX, no server).
// Precise mode (optional): photo is sent to Claude with the user's own API key.
// Facts: Wikipedia + Wikidata (with links). Danger: hand-checked list in data/danger.json.

import { visionWebDetect, decide, inatCheck, dangerByTaxa, RANK_NAME } from './engine.js';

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
    hint: 'Point at anything: object, place, product, plant, animal, art, text', precise: 'Precise mode', noCam: 'Camera not available. Pick a photo instead.',
    pickTitle: 'Not sure. Which one looks like yours?', tKey: 'Essentials', tSafe: 'Safety', tStory: 'Story', tWhere: 'Where', tPics: 'Photos', tSrc: 'Sources',
    histTitle: 'Saved on this phone', packTitle: 'Morocco travel pack', packIntro: 'Works without internet once saved. Tap a number to call.',
    packSave: 'Save pack for offline', emergency: 'Emergency numbers', dangerAnimals: 'Animals to know', settings: 'Settings',
    keyLabel: 'Google Cloud Vision API key', keyHelp: 'Stored only on this phone. Each photo is sent to Google Vision: 1000 free per month, then about 0.35 US cents each. In Google Cloud, restrict the key to the Vision API and to your GitHub Pages address.',
    aboutAi: 'Without internet, a small offline backup model (1000 kinds of things) runs inside the phone.', clear: 'Clear saved data', ok: 'OK',
    loadingAi: 'Preparing the AI on your phone', aiReady: 'AI ready, works offline', aiFail: 'AI could not load', sure: 'Sure', probably: 'Probably', notSure: 'Not sure',
    byPhone: 'Phone AI (free)', byClaude: 'Claude (precise)', agree: 'Phone AI agrees', disagree: 'Phone AI guessed', size: 'Length', weight: 'Weight', life: 'Lifespan', height: 'Height',
    status: 'Conservation', danger: 'Dangerous', caution: 'Be careful', low: 'Low risk', none: 'No danger', unknown: 'Unknown',
    whatToDo: 'If something happens', noDanger: 'Not in our danger list. Wild animals can still bite: keep your distance and do not touch.',
    objectSafe: 'This looks like an object, not an animal.', dangerAiOnly: 'This danger level is an AI estimate, not from our checked list.', checked: 'From our hand-checked danger list',
    readMore: 'Read more on Wikipedia', noStory: 'No history section found for this one.', noMap: 'No range map available.', noPics: 'No extra photos.',
    srcWiki: 'Text and photos', srcWd: 'Facts (size, status, map)', srcDanger: 'Danger levels and first aid', srcModel: 'Recognition',
    licence: 'Wikipedia text is CC BY-SA. Always check with locals or a doctor in an emergency.', saved: 'Saved on this phone', offline: 'Offline: showing saved info',
    noInfo: 'No Wikipedia article found.', needKey: 'Add your Google Vision key in Settings to search the web. Using the offline backup.', searchFail: 'Web search failed, using offline backup',
    modeWeb: 'Web search on', modeOff: 'No internet: offline backup', modeNoKey: 'Add Google Vision key (tap here)', step1: 'Searching the web for your photo…', step2: 'Checking sources…',
    noMatch: 'No match found on the web.', checksAgree: 'checks agree', yourPick: 'Your choice', tWhy: 'Investigate', tTree: 'Family', group: 'group', ruleFor: 'rule for',
    evLandmark: 'Recognised as a known landmark', evLogo: 'Its logo is in the photo', evText: 'Text in the photo mentions it',
    stExact: 'sites with this exact photo', stPages: 'pages with this photo', stSocial: 'social posts', exactYes: 'This exact photo is already online: it is not original, or it was shared.', exactNo: 'No exact copy found online: this photo looks original.',
    textTitle: 'Text in the photo', shops: 'Shops and prices', digMore: 'Dig further', news: 'News', mapTitle: 'Map', fromYou: 'from you', goThere: 'Directions',
    privTitle: 'A person', privText: 'ThirdEye does not identify people from photos, to protect their privacy. Try it on objects, places, products, animals, plants, art or text.',
    fIs: 'What it is', fMaker: 'Made by', fBrand: 'Brand', fDeveloper: 'Developer', fCreator: 'Created by', fArchitect: 'Architect', fAuthor: 'Author', fFounder: 'Founded by', fCreated: 'Created',
    fOpened: 'Opened', fPublished: 'Published', fCountry: 'Country', fLocated: 'Located in', fHQ: 'Headquarters', fMaterial: 'Made of', fStyle: 'Style', fGenre: 'Genre', fOwner: 'Owner',
    fPopulation: 'Population', fWidth: 'Width', fWebsite: 'Official website',
    evVision: 'Google found this name for matching photos', evPages: 'Named on web pages showing this photo', evBest: "Google's best guess agrees", evTree: 'Its own family was also found',
    evInat: 'Real sightings on iNaturalist', evInatMiss: 'Not found on iNaturalist', evWiki: 'Has a Wikipedia article', whyTitle: 'Why we think so', googleSaid: 'Google best guess',
    otherNames: 'Other names found', social: 'On social media', pagesTitle: 'Pages with this photo', treeTitle: 'Family tree', noTree: 'No family tree (not a living thing, or unknown).',
    sightings: 'Sightings (iNaturalist)', nearSeen: 'sightings within 100 km of you', nearNone: 'No confirmed sightings within 100 km of you', nearNoGeo: 'Allow location to see sightings near you',
    rangeMap: 'Range map', similarWeb: 'Similar photos on the web', offlineMode: 'Offline backup: the small phone model guessed this. Connect to internet for a web search.',
    thinking: 'Looking…', emptyHist: 'Nothing saved yet. Every result is saved here automatically.', packSaved: 'Saved for offline ✓', packSaving: 'Saving…',
    alsoMaybe: 'Could also be', lookalikes: 'Look-alikes', cleared: 'Cleared', iucn: { LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct', DD: 'Data deficient' },
  },
  fr: {
    hint: 'Visez n\'importe quoi : objet, lieu, produit, plante, animal, œuvre, texte', precise: 'Mode précis', noCam: 'Caméra indisponible. Choisissez une photo.',
    pickTitle: 'Pas sûr. Lequel ressemble au vôtre ?', tKey: 'Essentiel', tSafe: 'Sécurité', tStory: 'Histoire', tWhere: 'Où', tPics: 'Photos', tSrc: 'Sources',
    histTitle: 'Enregistré sur ce téléphone', packTitle: 'Pack voyage Maroc', packIntro: 'Fonctionne sans internet une fois enregistré. Touchez un numéro pour appeler.',
    packSave: 'Enregistrer pour hors-ligne', emergency: "Numéros d'urgence", dangerAnimals: 'Animaux à connaître', settings: 'Réglages',
    keyLabel: 'Clé API Google Cloud Vision', keyHelp: 'Gardée uniquement sur ce téléphone. Chaque photo est envoyée à Google Vision : 1000 gratuites par mois, puis environ 0,35 centime de dollar. Dans Google Cloud, limitez la clé à l\'API Vision et à votre adresse GitHub Pages.',
    aboutAi: 'Sans internet, un petit modèle de secours (1000 sortes de choses) tourne dans le téléphone.', clear: 'Effacer les données', ok: 'OK',
    loadingAi: "Préparation de l'IA sur le téléphone", aiReady: 'IA prête, fonctionne hors-ligne', aiFail: "L'IA n'a pas pu se charger", sure: 'Sûr', probably: 'Probablement', notSure: 'Pas sûr',
    byPhone: 'IA du téléphone (gratuit)', byClaude: 'Claude (précis)', agree: "L'IA du téléphone est d'accord", disagree: "L'IA du téléphone pensait", size: 'Longueur', weight: 'Poids', life: 'Durée de vie', height: 'Hauteur',
    status: 'Conservation', danger: 'Dangereux', caution: 'Prudence', low: 'Risque faible', none: 'Sans danger', unknown: 'Inconnu',
    whatToDo: 'En cas de problème', noDanger: "Absent de notre liste de dangers. Un animal sauvage peut quand même mordre : gardez vos distances.",
    objectSafe: 'Cela ressemble à un objet, pas à un animal.', dangerAiOnly: "Ce niveau de danger est une estimation de l'IA, pas de notre liste vérifiée.", checked: 'De notre liste de dangers vérifiée à la main',
    readMore: 'Lire la suite sur Wikipédia', noStory: "Pas de section historique trouvée.", noMap: 'Pas de carte de répartition.', noPics: 'Pas d\'autres photos.',
    srcWiki: 'Texte et photos', srcWd: 'Faits (taille, statut, carte)', srcDanger: 'Niveaux de danger et premiers secours', srcModel: 'Reconnaissance',
    licence: 'Texte Wikipédia sous CC BY-SA. En urgence, vérifiez toujours auprès des habitants ou d\'un médecin.', saved: 'Enregistré sur ce téléphone', offline: 'Hors-ligne : infos enregistrées',
    noInfo: 'Aucun article Wikipédia trouvé.', needKey: 'Ajoutez votre clé Google Vision dans Réglages pour chercher sur le web. Secours hors-ligne utilisé.', searchFail: 'Recherche web en échec, secours hors-ligne utilisé',
    modeWeb: 'Recherche web activée', modeOff: 'Pas d\'internet : secours hors-ligne', modeNoKey: 'Ajoutez la clé Google Vision (touchez ici)', step1: 'Recherche de votre photo sur le web…', step2: 'Vérification des sources…',
    noMatch: 'Aucune correspondance sur le web.', checksAgree: 'vérifications d\'accord', yourPick: 'Votre choix', tWhy: 'Enquête', tTree: 'Famille', group: 'groupe', ruleFor: 'règle pour',
    evLandmark: 'Reconnu comme un lieu célèbre', evLogo: 'Son logo est sur la photo', evText: 'Le texte de la photo le mentionne',
    stExact: 'sites avec cette photo exacte', stPages: 'pages avec cette photo', stSocial: 'posts sur les réseaux', exactYes: 'Cette photo exacte est déjà en ligne : elle n\'est pas originale, ou a été partagée.', exactNo: 'Aucune copie exacte en ligne : la photo semble originale.',
    textTitle: 'Texte dans la photo', shops: 'Boutiques et prix', digMore: 'Creuser plus', news: 'Actualités', mapTitle: 'Carte', fromYou: 'de vous', goThere: 'Itinéraire',
    privTitle: 'Une personne', privText: 'ThirdEye n\'identifie pas les personnes sur les photos, pour protéger leur vie privée. Essayez sur des objets, lieux, produits, animaux, plantes, œuvres ou textes.',
    fIs: 'Ce que c\'est', fMaker: 'Fabriqué par', fBrand: 'Marque', fDeveloper: 'Développeur', fCreator: 'Créé par', fArchitect: 'Architecte', fAuthor: 'Auteur', fFounder: 'Fondé par', fCreated: 'Création',
    fOpened: 'Ouverture', fPublished: 'Publication', fCountry: 'Pays', fLocated: 'Situé à', fHQ: 'Siège', fMaterial: 'Matériau', fStyle: 'Style', fGenre: 'Genre', fOwner: 'Propriétaire',
    fPopulation: 'Population', fWidth: 'Largeur', fWebsite: 'Site officiel',
    evVision: 'Google a trouvé ce nom pour des photos semblables', evPages: 'Nommé sur des pages qui montrent cette photo', evBest: 'La meilleure supposition de Google est d\'accord', evTree: 'Sa propre famille a aussi été trouvée',
    evInat: 'Observations réelles sur iNaturalist', evInatMiss: 'Introuvable sur iNaturalist', evWiki: 'A un article Wikipédia', whyTitle: 'Pourquoi on le pense', googleSaid: 'Supposition de Google',
    otherNames: 'Autres noms trouvés', social: 'Sur les réseaux sociaux', pagesTitle: 'Pages avec cette photo', treeTitle: 'Arbre de famille', noTree: 'Pas d\'arbre de famille (pas un être vivant, ou inconnu).',
    sightings: 'Observations (iNaturalist)', nearSeen: 'observations à moins de 100 km de vous', nearNone: 'Aucune observation confirmée à moins de 100 km', nearNoGeo: 'Autorisez la position pour voir les observations proches',
    rangeMap: 'Carte de répartition', similarWeb: 'Photos semblables sur le web', offlineMode: 'Secours hors-ligne : le petit modèle du téléphone a deviné. Connectez-vous pour une recherche web.',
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
const cap1 = (x) => (x && !/^[a-z]+[A-Z0-9]/.test(x) ? x.charAt(0).toUpperCase() + x.slice(1) : x); // keep 'iPhone', 'eBay'
const prettyLabel = (label) => cap1(label.split(',')[0].trim());
const isAnimalIdx = (i) => i >= 0 && i <= 397;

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
const STORY_RE = { en: /relationship with humans|human|culture|history|mytholog|folklore|domesticat|symbol|religion|in art|etymology|uses|background|development|design|construction|architecture|production|reception|legacy|origin/i, fr: /histoire|culture|mytholog|homme|humain|symbol|domestication|religion|étymologie|art|légende|utilisation|conception|construction|architecture|production|réception|héritage|origine/i };
const WHERE_RE = { en: /distribution|habitat|range|ecology/i, fr: /répartition|habitat|distribution|écologie|aire/i };
const DANGER_RE = { en: /venom|toxic|bite|sting|danger|attack|poison/i, fr: /venin|toxi|morsure|piqûre|danger|attaque|poison/i };

const GEN_FACTS = [
  ['P31', 'fIs', 'item'], ['P176', 'fMaker', 'item'], ['P1716', 'fBrand', 'item'], ['P178', 'fDeveloper', 'item'], ['P170', 'fCreator', 'item'], ['P84', 'fArchitect', 'item'],
  ['P50', 'fAuthor', 'item'], ['P112', 'fFounder', 'item'], ['P571', 'fCreated', 'time'], ['P1619', 'fOpened', 'time'], ['P577', 'fPublished', 'time'], ['P17', 'fCountry', 'item'],
  ['P131', 'fLocated', 'item'], ['P159', 'fHQ', 'item'], ['P186', 'fMaterial', 'item'], ['P149', 'fStyle', 'item'], ['P136', 'fGenre', 'item'], ['P127', 'fOwner', 'item'],
  ['P1082', 'fPopulation', 'qty'], ['P2049', 'fWidth', 'qty'], ['P856', 'fWebsite', 'url'],
];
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
  // general facts for any kind of thing (who made it, when, where, website...)
  const itemProps = GEN_FACTS.filter((f) => f[2] === 'item');
  const ids = [...new Set(itemProps.flatMap(([p]) => (claims[p] || []).slice(0, 3).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean)))].slice(0, 45);
  let labels = {};
  if (ids.length) try { const L = await jget(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join('|')}&props=labels&languages=${lang}|en&format=json&origin=*`);
    labels = Object.fromEntries(Object.entries(L.entities).map(([k, e]) => [k, e.labels?.[lang]?.value || e.labels?.en?.value || k])); } catch {}
  const general = [];
  for (const [p, key, type] of GEN_FACTS) {
    const vals = (claims[p] || []).filter((c) => c.rank !== 'deprecated').slice(0, 3).map((c) => c.mainsnak?.datavalue?.value).filter((v) => v != null);
    if (!vals.length) continue;
    let txt = '';
    if (type === 'item') txt = vals.map((v) => labels[v.id]).filter(Boolean).join(', ');
    else if (type === 'time') { const m = String(vals[0].time || '').match(/^([+-]\d+)-(\d\d)-(\d\d)/); if (m) txt = (+m[1] < 0 ? -m[1] + ' BC' : String(+m[1])) + (vals[0].precision >= 11 ? `-${m[2]}-${m[3]}` : ''); }
    else if (type === 'url') txt = vals[0];
    else if (type === 'qty') txt = qty(claims, p);
    if (txt) general.push({ key, txt, type });
  }
  const coordV = claimVal(claims, 'P625');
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
    gallery, general, coord: coordV?.latitude != null ? { lat: coordV.latitude, lng: coordV.longitude } : null,
  };
  return data;
}

/* ---------------- danger list ---------------- */
let DANGER = null;
const dangerP = fetch('./data/danger.json').then((r) => r.json()).then((d) => (DANGER = d)).catch(() => (DANGER = { classes: {}, firstAid: {}, rules: [] }));

/* ---------------- location (optional, for "seen near you") ---------------- */
let geoCache = store.get('te_geo', null);
function getGeo() {
  if (geoCache && Date.now() - geoCache.ts < 6 * 3600e3) return Promise.resolve(geoCache);
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition((p) => { geoCache = { lat: +p.coords.latitude.toFixed(2), lng: +p.coords.longitude.toFixed(2), ts: Date.now() }; store.set('te_geo', geoCache); ok(geoCache); },
      () => ok(null), { timeout: 5000, maximumAge: 3600e3 });
  });
}

/* ---------------- identify flow ---------------- */
let current = null;
async function identify(dataUrl) {
  document.body.classList.add('scanning');
  current = { id: Date.now(), photo: dataUrl, thumb: await thumb(dataUrl), guesses: [], web: null };
  resetResult(dataUrl); show('res');
  $('#resName').textContent = t('thinking');
  await dangerP;
  const key = store.get('te_gkey', '');
  const online = navigator.onLine && key;
  if (online) {
    try {
      $('#sureWho').textContent = t('step1');
      const geoP = getGeo();
      const web = await visionWebDetect(dataUrl, key);
      $('#sureWho').textContent = t('step2');
      const d = await decide(web, { lang, geo: await geoP, rules: DANGER.rules || [] });
      document.body.classList.remove('scanning');
      if (d.winner) { current.d = slimDecision(d); return choose(candToChoice(d.winner)); }
      if (d.privacy) return showPrivacy();
      toast(t('noMatch'), 4000);
    } catch (e) { toast(t('searchFail') + ' (' + String(e.message || e).slice(0, 80) + ')', 5000); }
  } else if (!key) toast(t('needKey'), 4000);
  // offline backup: the small phone model
  try {
    current.guesses = await classify(dataUrl);
    const g = current.guesses[0];
    document.body.classList.remove('scanning');
    return choose({ source: 'phone', idx: g.idx, title: labelToTitle(g.label), name: prettyLabel(g.label), score: g.score });
  } catch { document.body.classList.remove('scanning'); $('#resName').textContent = t('aiFail'); }
}
// keep only what we need to show and save
function slimDecision(d) {
  const c = (x) => x && ({ qid: x.qid, name: x.name, label: x.label, sci: x.sci, enTitle: x.enTitle, score: x.score, confidence: x.confidence, checks: x.checks, ev: x.ev, tree: x.tree, alias: x.alias,
    isParentOf: x.isParentOf, generic: x.generic, kind: x.kind, coord: x.coord });
  const pg = (list, n) => (list || []).slice(0, n).map((p) => ({ url: p.url, title: (p.pageTitle || '').replace(/<[^>]+>/g, ''), exact: !!(p.fullMatchingImages || []).length }));
  return { winner: c(d.winner), cands: d.cands.map(c), inat: d.inat, danger: d.danger, best: d.best, pages: pg(d.pages, 12), social: pg(d.social, 8), shops: pg(d.shops, 8),
    similar: d.similar, text: (d.text || '').slice(0, 1500), exact: d.exact, exactPages: d.exactPages, landmarks: d.landmarks, logos: d.logos, personSeen: d.personSeen };
}
function showPrivacy() {
  current.choice = { source: 'privacy', name: t('privTitle'), score: 0, title: '' };
  $('#resName').textContent = t('privTitle'); $('#resSci').textContent = '';
  $('#ringTxt').textContent = '🔒'; $('#sureTxt').textContent = t('privTitle'); $('#sureWho').textContent = '';
  $$('.card').forEach((c) => (c.innerHTML = ''));
  $('#t-key').innerHTML = `<div class="warn">${t('privText')}</div>`;
  applyTabs('privacy');
}
const candToChoice = (c) => ({ source: 'web', qid: c.qid, title: c.enTitle || c.name, name: cap1(c.label || c.name), sci: c.sci, kind: c.kind, score: c.confidence ?? 0 });
// show only the tabs that make sense for this kind of thing
const TABS_BY_KIND = { living: ['t-key', 't-safe', 't-why', 't-tree', 't-where', 't-story', 't-pics', 't-src'], place: ['t-key', 't-why', 't-where', 't-story', 't-pics', 't-src'],
  thing: ['t-key', 't-why', 't-story', 't-pics', 't-src'], privacy: ['t-key'] };
function applyTabs(kind) {
  const on = new Set(TABS_BY_KIND[kind] || TABS_BY_KIND.living);
  $$('#tabs button').forEach((b) => b.classList.toggle('hidden', !on.has(b.dataset.tab)));
  $$('.card').forEach((c) => c.classList.toggle('hidden', !on.has(c.id)));
}

async function choose(choice) {
  current.choice = choice;
  renderTrust();
  $('#resName').textContent = choice.name;
  let info = await loadInfo(choice.title).catch(() => null);
  current.info = info;
  // if the user picked another candidate, refresh the cross-checks for it
  if (choice.source === 'web' && current.d && choice.qid !== current.d.winner.qid) {
    const c = current.d.cands.find((x) => x.qid === choice.qid);
    current.d.inat = c?.sci ? await inatCheck(c.sci, lang, geoCache) : null;
    current.d.danger = c?.sci ? dangerByTaxa(DANGER.rules, [c.sci, ...(c.tree || []).map((a) => a.name)]) : null;
  }
  current.danger = dangerFor(choice);
  renderResult();
  saveHistory();
}

function dangerFor(choice) {
  if (choice.source === 'web') {
    const d = current.d?.danger;
    const cand = current.d?.cands.find((x) => x.qid === choice.qid) || {};
    const living = cand.kind === 'living' || cand.sci;
    if (d) return { level: d.level, why: d.why, aid: d.aid, checked: true, matched: d.matched };
    return living ? { level: 'unknown', why: { en: T.en.noDanger, fr: T.fr.noDanger }, checked: true, nolist: true } : { level: 'none', object: true };
  }
  if (choice.source === 'phone' && isAnimalIdx(choice.idx)) {
    const d = DANGER.classes[String(choice.idx)];
    return d ? { ...d, checked: true } : { level: 'unknown', why: { en: T.en.noDanger, fr: T.fr.noDanger }, checked: true, nolist: true };
  }
  return { level: 'none', object: true };
}

/* ---------------- rendering ---------------- */
function resetResult(photo) {
  $('#userPhoto').src = photo; $('#userPhoto').classList.remove('hidden'); $('#heroImg').removeAttribute('src'); $('#heroBg').style.backgroundImage = `url(${photo})`;
  $('#dangerBadge').textContent = ''; $('#dangerBadge').className = 'badge'; $('#resSci').textContent = '';
  $('#pick').classList.add('hidden'); $('#ringTxt').textContent = '–'; $('#ringFg').style.strokeDasharray = '0 100'; $('#sureTxt').textContent = '…'; $('#sureWho').textContent = '';
  resetCards(); applyTabs('living'); selectTab('t-key', false);
}
function resetCards() { $$('.card').forEach((c) => (c.innerHTML = '<div class="skel"></div>')); $('#heroImg').removeAttribute('src'); }
function sureWord(score) { return score >= 0.6 ? t('sure') : score >= 0.3 ? t('probably') : t('notSure'); }
function renderTrust() {
  const ch = current.choice; const pct = Math.round(ch.score * 100);
  $('#ringTxt').textContent = pct + '%';
  $('#ringFg').style.strokeDasharray = `${pct} 100`;
  $('#ringFg').style.stroke = ch.score >= 0.6 ? 'var(--grn)' : ch.score >= 0.3 ? 'var(--org)' : 'var(--red)';
  $('#sureTxt').textContent = sureWord(ch.score);
  const w = current.d?.winner;
  $('#sureWho').textContent = ch.source === 'web' ? (w && ch.qid === w.qid ? `${w.checks} ${t('checksAgree')}` : t('yourPick')) : ch.source === 'phone' ? t('byPhone') : t('checked');
  const showPick = ch.source === 'web' ? (current.d?.winner?.confidence ?? 1) < 0.6 && current.d.cands.length > 1 : ch.source === 'phone' && current.guesses[0]?.score < 0.6;
  if (showPick) renderPick(); else $('#pick').classList.add('hidden');
}
async function renderPick() {
  const opts = current.d && current.choice.source === 'web'
    ? current.d.cands.filter((c) => !c.generic).slice(0, 3).map(candToChoice)
    : current.guesses.slice(0, 3).map((g) => ({ source: 'phone', idx: g.idx, title: labelToTitle(g.label), name: prettyLabel(g.label), score: g.score }));
  if (opts.length < 2) return $('#pick').classList.add('hidden');
  const grid = $('#pickGrid'); $('#pick').classList.remove('hidden');
  grid.innerHTML = opts.map((o, i) => `<button data-i="${i}" class="${o.title === current.choice.title ? 'on' : ''}"><img alt=""><span>${esc(o.name)}</span></button>`).join('');
  grid.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    const o = { ...opts[+b.dataset.i] }; if (o.source === 'web' && o.qid !== current.d.winner.qid) o.score = current.choice.score;
    grid.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    resetCards(); choose(o);
  }));
  opts.forEach(async (o, i) => { const s = await summary('en', o.title); const img = grid.querySelector(`[data-i="${i}"] img`); if (s?.thumbnail && img) img.src = s.thumbnail.source; });
}
function distKm(a, b) { const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(x))).toLocaleString(lang); }
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const EVTXT = (e) => ({
  landmark: t('evLandmark'), logo: t('evLogo'), text: t('evText'),
  vision: t('evVision'), pages: `${t('evPages')} (${e.n})`, best: t('evBest'), tree: `${t('evTree')}: ${(e.names || []).join(', ')}`,
  inat: `${t('evInat')} (${(e.obs || 0).toLocaleString(lang)})`, 'inat-miss': t('evInatMiss'), wiki: t('evWiki'),
}[e.k]);

function renderResult() {
  const { info, danger, choice } = current;
  const d = current.d; const cand = d?.cands.find((x) => x.qid === choice.qid);
  const P = info ? (info.page[lang] || info.page.en) : null;
  const kind = choice.kind || cand?.kind || (choice.source === 'phone' ? (isAnimalIdx(choice.idx) ? 'living' : 'thing') : 'living');
  const coord = info?.coord || cand?.coord || null;
  applyTabs(kind === 'thing' && coord ? 'place' : kind);
  if (info?.image) { $('#heroImg').src = info.image; $('#heroBg').style.backgroundImage = `url(${info.image})`; }
  $('#resName').textContent = cap1(lang === 'fr' && info?.page?.fr ? info.page.fr.title : (d?.inat?.common && choice.source === 'web' ? d.inat.common : choice.name));
  $('#resSci').textContent = info?.sci || choice.sci || P?.desc || '';
  const b = $('#dangerBadge'); b.className = 'badge lv-' + danger.level;
  b.textContent = danger.object ? '' : ({ danger: '⚠ ', caution: '! ', low: '✓ ', none: '✓ ', unknown: '? ' }[danger.level] + t(danger.level));

  // essentials
  const f = info?.facts || {};
  const factHtml = [['size', f.size], ['weight', f.weight], ['height', f.height], ['life', f.life]].filter((x) => x[1])
    .map(([k, v]) => `<div class="fact"><small>${t(k)}</small><b>${esc(v)}</b></div>`).join('');
  const iucnHtml = info?.iucn ? `<div class="fact"><small>${t('status')} (IUCN)</small><b><span class="iucn" style="background:${IUCN_COLOR[info.iucn]};color:#05070d">${info.iucn}</span> ${esc(t('iucn')[info.iucn])}</b></div>` : '';
  const obsHtml = (d?.inat?.found ? `<div class="fact"><small>${t('sightings')}</small><b>${d.inat.obs.toLocaleString(lang)}</b></div>` : '') +
    (info?.general || []).filter((g) => kind !== 'living' || g.key !== 'fIs').map((g) => `<div class="fact${g.type === 'url' || g.txt.length > 28 ? ' wide' : ''}"><small>${t(g.key)}</small><b>${g.type === 'url' ? `<a href="${esc(g.txt)}" target="_blank" rel="noopener">${esc(host(g.txt))} ↗</a>` : esc(g.txt)}</b></div>`).join('');
  $('#t-key').innerHTML = P ? `
    <h3>${esc(P.desc || t('tKey'))}</h3>
    <p class="lead">${esc(P.extract)}</p>
    ${factHtml || iucnHtml || obsHtml ? `<div class="facts">${iucnHtml}${factHtml}${obsHtml}</div>` : ''}
    <a class="more" href="${esc(P.url)}" target="_blank" rel="noopener">${t('readMore')} ↗</a>`
    : `<p>${t('noInfo')}</p>`;

  // safety
  const aidKey = danger.aid; const aid = aidKey && DANGER.firstAid[aidKey]?.[lang];
  const why = danger.why?.[lang] || danger.why?.en || '';
  const calls = (danger.level === 'danger' || danger.level === 'caution') ? `<div class="call"><a href="tel:15">📞 15</a><a href="tel:112">📞 112</a>${aidKey === 'scorpion' || aidKey === 'snake' ? '<a href="tel:0801000180">☠ 0801 000 180</a>' : ''}</div>` : '';
  $('#t-safe').innerHTML = danger.object ? `<div class="safety lv-none"><div class="big">✓</div><p>${t('objectSafe')}</p></div>` : `
    <div class="safety lv-${danger.level}"><div class="big">${t(danger.level)}</div><p>${esc(why)}</p>
      <small class="muted">✔ ${t('checked')}${danger.matched ? ` · ${t('ruleFor')} <i>${esc(danger.matched)}</i>` : ''}</small></div>
    ${aid ? `<div class="aid"><h3>${t('whatToDo')}</h3><p>${esc(aid)}</p>${calls}</div>` : calls}
    ${P?.dangerTxt?.[0] ? `<div class="story-sec"><h4>${esc(P.dangerTxt[0].head)}</h4><p>${esc(P.dangerTxt[0].body)}</p></div>` : ''}`;

  // why we think so (evidence)
  if (d) {
    const ev = (cand?.ev || []).map((e) => `<li class="${e.w > 0 ? 'ok' : e.k === 'inat-miss' ? 'bad' : ''}">${e.w > 0 ? '✔' : e.k === 'inat-miss' ? '✖' : '•'} ${esc(EVTXT(e))}</li>`).join('');
    const others = d.cands.filter((c) => c.qid !== choice.qid).slice(0, 5).map((c) => `<span class="chip">${esc(cap1(c.label || c.name))} <em>${c.generic ? t('group') : Math.round((c.score / d.cands[0].score) * 100) + '%'}</em></span>`).join('');
    const pg = d.pages.slice(0, 8).map((p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title || host(p.url))}</a><small>${esc(host(p.url))}</small></li>`).join('');
    const so = (d.social || []).map((p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title || host(p.url))}</a><small>${esc(host(p.url))}</small></li>`).join('');
    const sh = (d.shops || []).map((p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title || host(p.url))}</a><small>${esc(host(p.url))}</small></li>`).join('');
    const q = encodeURIComponent(choice.name);
    $('#t-why').innerHTML = `<div class="stats">
        <div><b>${d.exact ? d.exactPages || d.exact : 0}</b><small>${t('stExact')}</small></div>
        <div><b>${d.pages.length}</b><small>${t('stPages')}</small></div>
        <div><b>${(d.social || []).length}</b><small>${t('stSocial')}</small></div></div>
      <p class="muted small">${d.exact ? t('exactYes') : t('exactNo')}</p>
      <h3>${t('whyTitle')}</h3><ul class="ev">${ev}</ul>
      ${d.best?.length ? `<p class="muted small">${t('googleSaid')}: « ${esc(d.best.join(', '))} »</p>` : ''}
      ${d.text ? `<h3>${t('textTitle')}</h3><pre class="ocr">${esc(d.text)}</pre>` : ''}
      ${others ? `<h3>${t('otherNames')}</h3><div class="chips">${others}</div>` : ''}
      ${so ? `<h3>${t('social')}</h3><ul class="links">${so}</ul>` : ''}
      ${sh ? `<h3>${t('shops')}</h3><ul class="links">${sh}</ul>` : ''}
      ${pg ? `<h3>${t('pagesTitle')}</h3><ul class="links">${pg}</ul>` : ''}
      <h3>${t('digMore')}</h3><div class="chips">
        <a class="chip" href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">Google</a>
        <a class="chip" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a>
        <a class="chip" href="https://www.reddit.com/search/?q=${q}" target="_blank" rel="noopener">Reddit</a>
        <a class="chip" href="https://news.google.com/search?q=${q}" target="_blank" rel="noopener">${t('news')}</a>
        <a class="chip" href="https://www.tiktok.com/search?q=${q}" target="_blank" rel="noopener">TikTok</a>
        <a class="chip" href="https://www.instagram.com/explore/tags/${encodeURIComponent(choice.name.replace(/\s+/g, '').toLowerCase())}/" target="_blank" rel="noopener">Instagram</a></div>`;
  } else {
    $('#t-why').innerHTML = `<div class="warn">${t('offlineMode')}</div>` + (current.guesses.length ? `<ul class="ev">${current.guesses.slice(0, 4).map((g) => `<li>• ${esc(prettyLabel(g.label))} ${Math.round(g.score * 100)}%</li>`).join('')}</ul>` : '');
  }

  // family tree
  const tree = (cand?.tree || []).filter((a) => a.rank >= 1 && a.rank <= 8 && Number.isInteger(a.rank));
  $('#t-tree').innerHTML = tree.length ? `<h3>${t('treeTitle')}</h3><ol class="tree">${tree.map((a, i) => `<li style="--i:${i}"><small>${RANK_NAME[a.rank][lang === 'fr' ? 1 : 0]}</small><b>${esc(cap1(a.label || a.name))}</b> <i>${esc(a.name)}</i></li>`).join('')}</ol>
    <p class="muted small">Wikidata</p>` : `<p class="muted">${t('noTree')}</p>`;

  // near you (iNaturalist) + range map + habitat
  const inat = d?.inat;
  const nearHtml = inat?.found ? `<div class="near"><b>${inat.near != null ? (inat.near ? `${inat.near.toLocaleString(lang)} ${t('nearSeen')}` : t('nearNone')) : t('nearNoGeo')}</b>
      ${inat.nearPhotos?.length ? `<div class="gallery">${inat.nearPhotos.map((o) => `<a href="${esc(o.url)}" target="_blank" rel="noopener"><img src="${esc(o.src)}" alt="" loading="lazy"><small>${esc(o.place || '')} ${esc(o.date || '')}</small></a>`).join('')}</div>` : ''}
      <a class="more" href="${esc(inat.url)}" target="_blank" rel="noopener">iNaturalist ↗</a></div>` : '';
  const placeHtml = coord ? `<h3>${t('mapTitle')}</h3><iframe class="osm" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${coord.lng - 0.02},${coord.lat - 0.012},${coord.lng + 0.02},${coord.lat + 0.012}&marker=${coord.lat},${coord.lng}"></iframe>
    <p class="muted small">${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}${geoCache ? ` · ${t('fromYou')} ${distKm(geoCache, coord)} km` : ''}</p>
    <div class="call"><a class="go" href="https://www.google.com/maps/dir/?api=1&destination=${coord.lat},${coord.lng}" target="_blank" rel="noopener">🧭 ${t('goThere')}</a></div>` : '';
  $('#t-where').innerHTML = (placeHtml + nearHtml + (info?.rangeMap ? `<h3>${t('rangeMap')}</h3><img class="map" src="${esc(info.rangeMap)}" alt="range map" loading="lazy">` : '') +
    (P?.where?.length ? P.where.map((s) => `<div class="story-sec"><h4>${esc(s.head)}</h4><p>${esc(s.body)}</p></div>`).join('') : '')) || `<p class="muted">${t('noMap')}</p>`;

  // story
  $('#t-story').innerHTML = P?.story?.length ? P.story.map((s) => `<div class="story-sec"><h4>${esc(s.head)}</h4><p>${esc(s.body)}</p></div>`).join('') + `<a class="more" href="${esc(P.url)}" target="_blank" rel="noopener">${t('readMore')} ↗</a>` : `<p class="muted">${t('noStory')}</p>`;
  // photos: Wikipedia/Commons + similar photos found on the web
  const sim = choice.source === 'web' && choice.qid === d?.winner?.qid ? (d?.similar || []) : [];
  $('#t-pics').innerHTML = (info?.gallery?.length ? `<h3>Wikimedia Commons</h3><div class="gallery">${info.gallery.map((g) => `<a href="https://commons.wikimedia.org/wiki/${encodeURIComponent(g.title)}" target="_blank" rel="noopener"><img src="${esc(g.src)}" alt="" loading="lazy"></a>`).join('')}</div>` : '') +
    (sim.length ? `<h3>${t('similarWeb')}</h3><div class="gallery">${sim.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></a>`).join('')}</div>` : '') || `<p class="muted">${t('noPics')}</p>`;
  // sources
  const how = choice.source === 'web' ? 'Google Cloud Vision (web search) + ThirdEye evidence rules' : choice.source === 'phone' ? 'ConvNeXt-tiny, ' + t('byPhone') : t('checked');
  $('#t-src').innerHTML = `<ul class="src">
    <li><small>${t('srcModel')}</small>${esc(how)} · ${Math.round(choice.score * 100)}%</li>
    ${P ? `<li><small>${t('srcWiki')}</small><a href="${esc(P.url)}" target="_blank" rel="noopener">Wikipedia: ${esc(P.title)}</a></li>` : ''}
    ${info?.qid ? `<li><small>${t('srcWd')}</small><a href="https://www.wikidata.org/wiki/${info.qid}" target="_blank" rel="noopener">Wikidata ${info.qid}</a></li>` : ''}
    ${inat?.found ? `<li><small>${t('sightings')}</small><a href="${esc(inat.url)}" target="_blank" rel="noopener">iNaturalist: ${esc(inat.name)}</a></li>` : ''}
    <li><small>${t('srcDanger')}</small>ThirdEye list, ${esc(DANGER.reviewed || '')}</li>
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
    const c = $('#cards'); const vis = [...c.children].filter((x) => !x.classList.contains('hidden')); const card = vis.reduce((best, x) => Math.abs(x.offsetLeft - c.offsetLeft - c.scrollLeft) < Math.abs(best.offsetLeft - c.offsetLeft - c.scrollLeft) ? x : best, vis[0]); if (card) selectTab(card.id, false);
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
  current = { id: 'pack-' + a.title, thumb: thumbs[a.title] || '', guesses: [], d: null, photo: thumbs[a.title] || '' };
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
$('#langBtn').addEventListener('click', () => { lang = lang === 'en' ? 'fr' : 'en'; store.set('te_lang', lang); applyLang(); modeLine(); });
function modeLine() { $('#modeLine').textContent = store.get('te_gkey', '') ? (navigator.onLine ? '🌐 ' + t('modeWeb') : '📴 ' + t('modeOff')) : '🔑 ' + t('modeNoKey'); }
$('#modeLine').addEventListener('click', () => $('#setBtn').click());
window.addEventListener('online', modeLine); window.addEventListener('offline', modeLine);
$('#setBtn').addEventListener('click', () => { $('#keyIn').value = store.get('te_gkey', ''); $('#setDlg').showModal(); });
$('#setDlg').addEventListener('close', () => {
  const v = $('#setDlg').returnValue;
  if (v === 'clear') { ['te_hist', 'te_packthumbs', 'te_packsaved'].forEach((k) => localStorage.removeItem(k)); caches?.delete?.('te-wiki'); toast(t('cleared')); }
  store.set('te_gkey', $('#keyIn').value.trim()); modeLine();
});
document.addEventListener('click', (e) => { if (e.target.closest('#shutter,#fileIn')) $('#userPhoto').classList.remove('hidden'); }, true);

applyLang(); modeLine();
history.replaceState({ id: 'cam' }, '');
startCamera();
loadClassifier().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
window.__te = { identify, classify, loadInfo, labelToTitle }; // for testing
