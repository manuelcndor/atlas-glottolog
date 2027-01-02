# Phylogenetic Language Atlas (`atlas-glottolog`)

Interactive 3D and 2D phylogenetic language tree atlas built from **Glottolog 5.4** and enriched with **Google Research LinguaMeta**.

- **Live site:** https://atlas-glottolog.cloud.run
- **Coverage:** 27,275 languoids · 237 families · 183 language isolates · 8 special groups · 8,128 languages (plus 495 bookkeeping, unattested, artificial, or speech-register entries) · 13,773 dialects
- **Enrichment:** 7,473 LinguaMeta matches · 5,389 languages with estimated L1+L2 speaker counts · 9,342 Glottolog MED documentation ratings · native endonyms · ISO 15924 writing systems · CLDR official status · Wikidata links & descriptions

## Features

- **Four synchronized tree lenses:**
  - **3D Living Canopy (`Tree3DView`):** WebGL / Three.js 3D sculptural tree with rising sap particles, almond leaves, isolate bonsai mode, camera presets, MRCA double-gyroscope comparison rings, and HD PNG export.
  - **2D Organic Tree (`OrganicTreeView`):** Upward canopy with tapered branches and animated lineage playback.
  - **Cladogram (`CladogramView`):** Classic left-to-right taxonomic tree with curved or orthogonal branches.
  - **Radial Wheel (`RadialTreeView`):** 360° circular layout for large families.
- **Narrated lineage tour (`LineageTourCard`):** “Recorrer” grows a language's lineage and pauses at the splits that matter to tell what separated there (`lineageStory.ts`); it can be paused, stepped and replayed in the four tree lenses.
- **Plain-language details panel (`InspectorPanel`):** opens with a short summary built from the dataset (`nodeSummary.ts`) and uses Spanish or Russian names when a reliable one is known (`names.ts`).
- **Language globe (`landing/LanguageGlobe`):** one light per located language. Tapping one sends threads of light to its relatives (`globeKin.ts`, `globeThreads.ts`), and three lenses change what the globe tells: **Lights** (a five-step story that switches languages off by AES vitality), **Words** (how “two”, “water” or “night” sound in thousands of languages) and **Countries** (languages, families and risk per country). Loaded only when the reader gets close; without WebGL the map takes its place.
- **Forest of languages (`forest/ForestView`):** the families and isolates with a known place (419) as trees of one 3D forest, each near its home, with one leaf per language and the extinct ones fallen on the ground. Drawn in four draw calls.
- **Share cards (`landing/ShareCardDialog`):** a 1080×1350 picture of a language with its branch and relatives, drawn in the browser (`shareCard.ts`).
- **Shareable links:** `?kin=<glottocode>` opens the globe with the threads of a language, `?country=PE` a country, `?word=water` a word and `?view=forest` the forest. Each language has its own preview image and text for WhatsApp and the like.
- **Language of the day (`landing/LanguageOfTheDay`).**
- **Editorial Panorama (`PanoramaView`):**
  - Interactive botanical world-tree hero with Matter.js rigid-body script seals (`FloatingScriptTiles`).
  - Global Origins Map + Size Treemap switchable between **By languages** and **By speakers** (`L1+L2`).
  - The six largest families at a glance; the full list (`landing/FamilyIndex`) opens in its own window, searchable by English/Spanish/Russian names, native endonyms, ISO 639-3, Glottocode, and region.
- **Start with your language (`landing/StartWithYourLanguage`):** suggests languages from the browser's own language list and time zone (never sent anywhere; see `startLanguages.ts`), tells their story and replays their lineage in 3D.
- **Inspector & Global Search:** Detailed specimen panel with copyable Glottocode / ISO 639-3, L1+L2 speaker counts (with family coverage notes), AES vitality (1–6), Glottolog MED documentation depth (1–5), embedded world mini-map, writing systems, official status, full ancestral lineage, and direct links to Glottolog.org and Wikidata.
- **Localization & Theme:** English, Spanish and Russian (`PolyglotVernier`), starting with the browser's language; uniform Obsidian Dark default with full-site Warm Archival Parchment toggle (`CelestialEclipseDial`).
- **Are they related? (`landing/KinshipQuiz`):** six-pair guessing game on the landing page; each answer draws the shared trunk or the separate roots and explains why (`kinshipQuiz.ts`).

## Quick Start

Requires [Bun](https://bun.sh) (or Node.js 22+).

```bash
bun install
bun run dev
```

Build and verify locally:

```bash
bun run typecheck
bun run build
bun run test
PORT=8080 node server.js
```

`bun run test` checks the committed dataset (speaker sums, quiz answers, search, common ancestors) and, once `dist/` exists, the production server. GitHub Actions runs all of it on every pull request (`.github/workflows/ci.yml`).

## Data Pipeline

Prebuilt JSON datasets are already committed in `public/data/` (~6.5 MB) so local builds and AI agents can work immediately without downloading external archives.

To rebuild `public/data/` from raw Glottolog 5.4 and LinguaMeta sources:

```bash
bun run data:build
```

`scripts/build-glottolog-data.mjs` caches source archives in `data-raw/` (gitignored):
- `glottolog_languoid.csv.zip` (Glottolog 5.4 via Zenodo)
- `languages.csv` & `values.csv` (Glottolog 5.4 CLDF)
- `linguameta.tsv` (Google Research `url-nlp`)

The words on the globe come from a second script, which reads the ASJP word lists:

```bash
bun run data:words
```

All sources are pinned to a fixed version and verified by SHA-256, so the build is reproducible. To upgrade one, change its URL and checksum in `SOURCES` and delete the cached file.

> **Speaker aggregation note:** Direct L1+L2 speaker counts are attached only to language/dialect nodes and summed strictly bottom-up for families. Multilingual speakers may legitimately appear in more than one language's L1+L2 estimate.
>
> **Macrolanguages:** LinguaMeta records some figures on ISO macrolanguages (Chinese, Swahili, Malagasy…) and sometimes repeats that total on one member. `MACRO_SPEAKER_RULES` lists every reviewed correction: usually the default member gets the macrolanguage figure minus its siblings' own figures. Iranian Persian is the one case where an existing LinguaMeta figure (12M) is overridden (72.4M), because it contradicts the Persian total (82M). When a figure cannot be split (Arabic, Zhuang…), it is stored in `gs` and shown as a joint figure, never added to totals. The build fails if a new double count appears.

## Project Structure

```text
├── index.html                  # App shell & theme initialization (Obsidian Dark default)
├── server.js                   # Express production server (precompressed dist/, security headers, /api/health)
├── tests/                      # bun test: dataset, text helpers and server
├── scripts/
│   ├── build-glottolog-data.mjs # Glottolog 5.4 + LinguaMeta -> public/data/*.json pipeline
│   └── build-words-data.mjs    # ASJP v21 -> public/data/words.json
├── public/og/                  # Preview image of shared links, one per language
├── public/data/                # Prebuilt overview.json, isolates.json, search-index.json, globe.json, words.json, trees/*.json
└── src/
    ├── App.tsx                 # Top-level view state, URL sync, theme & comparison state
    ├── types/glottolog.ts      # Core data interfaces (TreeNode, RootSummary, DatasetMeta, MedLevel)
    ├── lib/
    │   ├── i18n.tsx            # EN / ES / RU localization & pluralization
    │   ├── theme.ts            # Palettes, AES/MED metadata, compact speaker/script/official formatters
    │   ├── treeUtils.ts        # Tree traversal, MRCA comparison, search index scoring
    │   ├── tree3dLayout.ts     # 3D canopy coordinates & layout
    │   ├── tree3dGeometry.ts   # Procedural Three.js trunk, branch, leaf & glow geometry
    │   ├── scriptTilePhysics.ts # Lazy-loaded Matter.js physics engine for landing seals
    │   └── fitLines.ts         # Multilingual display headline scaler (Latin + Cyrillic)
    └── components/
        ├── PanoramaView.tsx    # Landing acts, Origins Map/Treemap, Directory, Citations
        ├── InspectorPanel.tsx  # Node specimen drawer (speakers, AES, MED, scripts, official, Wikidata)
        ├── GlobalSearch.tsx    # Cmd/Ctrl+K search modal (names, aliases, endonyms, ISO, Glottocode)
        ├── HeaderBar.tsx       # Navigation + bespoke controls
        ├── controls/           # PolyglotVernier, CelestialEclipseDial, AstrolabeWanderButton
        ├── icons/              # Custom SVG cartographic glyphs & script seals
        ├── landing/            # HeroTree, LanguageGlobe and its panels, FamilyIndex, KinshipQuiz, StartWithYourLanguage…
        ├── forest/             # ForestView and its Three.js scene
        └── tree/               # Tree3DView, OrganicTreeView, CladogramView, RadialTreeView, TreeToolbar
```

## Cloud Run Deployment (Starter Tier)

This app is deployed on Google Cloud Run using the managed Node.js 22 runtime (no `Dockerfile` or `project.toml`):

- **Project:** set it once per terminal as `GCP_PROJECT_ID` (`gcloud projects list` shows yours)
- **Region:** `us-west2`
- **Service:** `atlas-filogenetico`
- **Custom Domain:** `https://atlas-glottolog.cloud.run`

Before deploying via `--run-upload`, build the frontend and prune `devDependencies` so the uploaded bundle stays lean:

```bash
bun install
bun run typecheck && bun run build
rm -rf node_modules && bun install --production --frozen-lockfile && node --check server.js
```

Then deploy:

```bash
export GCP_PROJECT_ID="your-project-id"
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy atlas-filogenetico \
  --project="$GCP_PROJECT_ID" \
  --billing-project="$GCP_PROJECT_ID" \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region="us-west2" --allow-unauthenticated \
  --max=1 --no-cpu-boost --labels=managed-by=antigravity --quiet
```

## License

The code is under the [MIT License](LICENSE). The dataset in `public/data/` is not: it keeps the terms of its sources, listed in [NOTICE.md](NOTICE.md).

## Data Sources & Citations

- **Glottolog 5.4:** Hammarström, Harald & Forkel, Robert & Haspelmath, Martin & Bank, Sebastian. 2026. *Glottolog 5.4.* Leipzig: Max Planck Institute for Evolutionary Anthropology.
- **Coastlines on the globe:** Natural Earth 1:110m, public domain (`src/lib/landOutline.ts`).
- **LinguaMeta:** Ritchie, Sandy & van Esch, Daan & Okonkwo, Uche & Vashishth, Shikhar & Drummond, Emily. 2024. *LinguaMeta: Unified Metadata for Thousands of Languages.* LREC-COLING 2024. Google Research.
- **ASJP Database (version 21):** Wichmann, Søren, Cecil H. Brown, and Eric W. Holman (eds.). 2025. CC BY 4.0. Words on the globe (`public/data/words.json`).
