# ThirdEye

Point your phone at an animal, plant or object: ThirdEye searches the web for your photo, checks what it finds against several sources, and shows the name, danger level, family tree, sightings near you, story and photos, with every fact linked to its source. Phone-only web app (GitHub Pages, no server).

## How it decides (our own rules, no AI deciding)
1. **See**: Google Cloud Vision *web detection* finds pages, names and similar photos for the picture.
2. **Link**: each name is tied to one exact Wikidata item through Google's entity id (P646 / P2671), not by guessing from text.
3. **Vote** (`docs/engine.js`): names that agree with each other (a species and its own family) support each other; names written on pages that show the photo add votes; vague words ("stock photography", "wildlife") are ignored; a group that contains a more precise answer becomes context, not the answer.
4. **Check**: the winner is cross-checked on iNaturalist (real sightings, and sightings within 100 km of you) and Wikipedia.
5. **Trust**: the % shows how far the winner stands out and how many independent checks agree. Under 60% the app says "Not sure" and lets you pick.

Danger levels and first aid come from a hand-checked list of taxon rules (`docs/data/danger.json`, built by `tools/make_danger.py`), matched against the family tree (for example everything in Viperidae).

Without internet, a small offline backup model (ConvNeXt-tiny, ImageNet 1000 classes) runs in the phone. Every result is saved on the phone, and the Morocco travel pack can be saved for offline use.

## Setup
1. GitHub: Settings > Pages > Branch `main`, folder `/docs`.
2. Google Cloud: create a project, enable **Cloud Vision API**, create an **API key**, restrict it to the Vision API and to the website `https://siqu45453.github.io/*`. Paste it in the app's Settings (stored only on the phone). 1000 photos/month free, then about $3.50 per 1000.

Licences: facebook/convnext-tiny-224 weights (Apache-2.0, ONNX by Xenova), Transformers.js (Apache-2.0), Wikipedia text CC BY-SA, iNaturalist and Wikimedia photos under their authors' licences.
