# ThirdEye

Point your phone camera at an animal or object: ThirdEye tells you its name, whether it is dangerous, key facts, its story, where it lives and photos. Phone-only web app (GitHub Pages, no server).

- **Free mode**: ConvNeXt-tiny (ImageNet-1k, 1000 classes) runs inside Chrome with Transformers.js. Works offline, photos never leave the phone.
- **Precise mode (optional)**: the photo is sent to Claude with your own API key (stored only on the phone, ~1-2 US cents per photo).
- **Facts** come from Wikipedia and Wikidata with links on every card. **Danger levels and first aid** come from a hand-checked list (`docs/data/danger.json`, built by `tools/make_danger.py`).
- **Offline**: every result is saved on the phone; the Morocco travel pack (emergency numbers, dangerous animals) can be saved for offline use.

Publish: Settings > Pages > Branch `main`, folder `/docs`.

Licences: model weights facebook/convnext-tiny-224 (Apache-2.0, ONNX export by Xenova); Transformers.js (Apache-2.0); Anthropic SDK (MIT); Wikipedia text CC BY-SA.
