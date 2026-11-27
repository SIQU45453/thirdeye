# ThirdEye

A visual search investigator. Point your phone at anything (object, product, brand, building, place, artwork, plant, animal, text): ThirdEye searches the web for your photo, checks what it finds against several sources, and builds a detailed report: what it is, who made it and when, where it is (map, directions), where the photo appears online (exact copies, social posts, shops), the text in the photo, its story, and for living things the danger level, family tree and sightings near you. Every fact links to its source. It never identifies people (privacy). Phone-only web app (GitHub Pages, no server).

## How it decides (our own rules, no AI deciding)
1. **See**: Google Cloud Vision finds matching pages, names, similar photos, landmarks, logos and the text in the picture.
2. **Link**: each name is tied to one exact Wikidata item through Google's entity id (P646 / P2671), not by guessing from text.
3. **Vote** (`docs/engine.js`): landmark, logo and photo text add votes; names that agree with each other (a species and its own family) support each other; a precise item beats its general class ("Hassan II Mosque" over "mosque"); names written on pages that show the photo add votes; vague words ("stock photography", "wildlife") are ignored; a group that contains a more precise answer becomes context, not the answer.
4. **Check**: the winner is cross-checked on iNaturalist (real sightings, and sightings within 100 km of you) and Wikipedia.
5. **Trust**: the % shows how far the winner stands out and how many independent checks agree. Under 60% the app says "Not sure" and lets you pick.

Danger levels and first aid come from a hand-checked list of taxon rules (`docs/data/danger.json`, built by `tools/make_danger.py`), matched against the family tree (for example everything in Viperidae).

Without internet, a small offline backup model (ConvNeXt-tiny, ImageNet 1000 classes) runs in the phone. Every result is saved on the phone, and the Morocco travel pack can be saved for offline use.

## Setup
1. GitHub: Settings > Pages > Branch `main`, folder `/docs`.
2. Google Cloud: create a project, enable **Cloud Vision API**, create an **API key**, restrict it to the Vision API and to the website `https://siqu45453.github.io/*`. Paste it in the app's Settings (stored only on the phone). 1000 photos/month free, then about 1 US cent per photo (4 Vision features).

Licences: facebook/convnext-tiny-224 weights (Apache-2.0, ONNX by Xenova), Transformers.js (Apache-2.0), Wikipedia text CC BY-SA, iNaturalist and Wikimedia photos under their authors' licences.
