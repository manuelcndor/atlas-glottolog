# Third-party data

The [MIT License](LICENSE) covers the source code of this project. It does **not** cover the
dataset in `public/data/`, which is adapted from the sources below and stays under their terms.

| Source | What it provides here | Terms |
| --- | --- | --- |
| [Glottolog 5.4](https://glottolog.org/) | Classification, names, coordinates, countries, vitality (AES) and documentation (MED) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [LinguaMeta](https://github.com/google-research/url-nlp/tree/main/linguameta) (Google Research) | Speaker estimates, native names, scripts, official status, Wikidata links and descriptions | Depends on the origin of each value, see below |
| [ASJP Database v21](https://asjp.clld.org/) | Words for eight everyday concepts (`public/data/words.json`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Natural Earth](https://www.naturalearthdata.com/) 1:110m | Land outlines on the globe (`src/lib/landOutline.ts`) | Public domain |

LinguaMeta [lists the licence of each of its own sources](https://github.com/google-research/url-nlp/tree/main/linguameta#sources-and-licensing):
Google Research, Glottolog and IETF (CC BY 4.0), Wikipedia and Wiktionary (CC BY-SA 4.0), Wikidata
(CC0 and CC BY-SA 3.0), Unicode CLDR ([Unicode License](https://www.unicode.org/license.txt)) and
ISO 639-3 ([SIL terms of use](https://iso639-3.sil.org/code_tables/download_tables#termsofuse)).
The LinguaMeta table used here does not say which source each value came from. Anyone reusing
`public/data/` should therefore credit Glottolog and LinguaMeta and treat the values taken from
LinguaMeta as possibly CC BY-SA 4.0 (share-alike).

## Changes made to the data

`scripts/build-glottolog-data.mjs` merges the sources into one tree per family and adds language
counts. It also adjusts some speaker figures recorded on macrolanguages (`MACRO_SPEAKER_RULES`),
corrects a few native names, shortens long descriptions, and adds Spanish and Russian names. The
authors of the sources do not endorse these changes.

`scripts/build-words-data.mjs` picks one ASJP word list per language and respells its codes with
ordinary letters, so that a reader without phonetic training can say them roughly. It also leaves
out a word list entry that was found to be wrong.

## How to cite

- Hammarström, Harald & Forkel, Robert & Haspelmath, Martin & Bank, Sebastian. 2026. *Glottolog 5.4.* Leipzig: Max Planck Institute for Evolutionary Anthropology.
- Ritchie, Sandy & van Esch, Daan & Okonkwo, Uche & Vashishth, Shikhar & Drummond, Emily. 2024. *LinguaMeta: Unified Metadata for Thousands of Languages.* LREC-COLING 2024. Google Research.
- Wichmann, Søren, Cecil H. Brown, and Eric W. Holman (eds.). 2025. *The ASJP Database (version 21).*
