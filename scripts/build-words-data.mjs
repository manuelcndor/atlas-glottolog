/**
 * Builds public/data/words.json: how thousands of languages say a handful of words.
 *
 * Source: ASJP Database v21 (Wichmann et al. 2025), CLDF version by Lexibank, CC BY 4.0.
 * ASJP writes words by sound in its own ASCII code; here they are respelled so they can be read
 * aloud without knowing it. Run after build-glottolog-data.mjs, which provides the languages.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT_DIR, 'data-raw');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const BASE_URL = 'https://raw.githubusercontent.com/lexibank/asjp/v21.1/cldf';
const SOURCES = {
  languages: {
    file: 'asjp-languages.csv',
    url: `${BASE_URL}/languages.csv`,
    sha256: '647174df2eb812eff370355b02b6843d76bfb2b082147bc263e5ccd4cc628be5',
  },
  forms: {
    file: 'asjp-forms.csv',
    url: `${BASE_URL}/forms.csv`,
    sha256: '4ee30b771a2cba59e7e904587f7f60dc3d823824a7b9aae9dd6f73a960139321',
  },
};

/** ASJP parameter number of each concept, in the order they are stored */
const CONCEPTS = [
  ['two', '12'],
  ['name', '100'],
  ['night', '92'],
  ['sun', '72'],
  ['water', '75'],
  ['tongue', '44'],
  ['hand', '48'],
  ['star', '74'],
];

/** ASJP often has several lists per language; these are the ones a speaker would recognise. */
const PREFERRED_LISTS = {
  mand1415: 'MANDARIN_2',
  plat1254: 'MALAGASY_MERINA',
  cent2142: 'PUKI',
  stan1318: 'STANDARD_ARABIC',
  nucl1643: 'JAPANESE_2',
  yoru1245: 'YORUBA',
  zulu1248: 'ZULU',
};

/** Entries that are not the plain word for the concept */
const LEFT_OUT = { para1311: ['hand'] };

const RESPELLING = {
  8: 'th', 4: 'n', c: 'ts', S: 'sh', Z: 'zh', C: 'ch', T: 'ty', 5: 'ñ', x: 'kh', N: 'ng',
  G: 'g', X: 'kh', 7: 'ʼ', L: 'll', E: 'e', 3: 'ə', '"': 'ʼ', '!': 'ǃ',
};

/** "c~uN3" -> "tsungə". `~` and `$` only say which symbols belong to one sound. */
export function respell(code) {
  let out = '';
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i];
    if (char === '~' || char === '$' || char === '%') continue;
    if (char === '*') out += '\u0303';
    else if (char === 'N' && /[gkqGxX]/.test(code[i + 1] ?? '')) out += 'n';
    else out += RESPELLING[char] ?? char;
  }
  return out.normalize('NFC').trim();
}

async function readSource({ file, url, sha256 }) {
  const dest = path.join(RAW_DIR, file);
  let buffer = await fs.readFile(dest).catch(() => null);
  if (!buffer) {
    console.log(`[download] ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed downloading ${url}: HTTP ${response.status}`);
    buffer = Buffer.from(await response.arrayBuffer());
    await fs.mkdir(RAW_DIR, { recursive: true });
    await fs.writeFile(dest, buffer);
  }
  const actual = createHash('sha256').update(buffer).digest('hex');
  assert.equal(actual, sha256, `Checksum mismatch for ${file}. Delete data-raw/${file} and retry.`);
  return buffer.toString('utf8');
}

function* parseCsv(text) {
  let header = null;
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      field = '';
      if (!header) header = row;
      else yield Object.fromEntries(header.map((name, k) => [name, row[k]]));
      row = [];
    } else field += char;
  }
}

/** Glottocode of any language or dialect -> its language */
async function readLanguages() {
  const languageOf = new Map();
  const names = new Map();
  const visit = (node, languageId) => {
    const own = node.l === 'l' ? node.id : languageId;
    if (node.l !== 'f' && own) languageOf.set(node.id, own);
    if (node.l === 'l') names.set(node.id, node.n);
    node.ch?.forEach((child) => visit(child, own));
  };
  const readJson = async (file) => JSON.parse(await fs.readFile(path.join(DATA_DIR, file), 'utf8'));
  for (const file of await fs.readdir(path.join(DATA_DIR, 'trees'))) {
    visit(await readJson(`trees/${file}`), null);
  }
  Object.values(await readJson('isolates.json')).forEach((node) => visit(node, null));
  const located = new Set((await readJson('globe.json')).items.map(([id]) => id));
  return { languageOf, names, located };
}

async function main() {
  const { languageOf, names, located } = await readLanguages();

  const listsOf = new Map();
  for (const row of parseCsv(await readSource(SOURCES.languages))) {
    const languageId = languageOf.get(row.Glottocode);
    if (!languageId || !located.has(languageId)) continue;
    if (!listsOf.has(languageId)) listsOf.set(languageId, []);
    listsOf.get(languageId).push({ id: row.ID, exact: row.Glottocode === languageId });
  }

  const conceptIndex = new Map(CONCEPTS.map(([, parameter], index) => [parameter, index]));
  const formsOf = new Map();
  for (const row of parseCsv(await readSource(SOURCES.forms))) {
    const index = conceptIndex.get(row.Parameter_ID);
    if (index === undefined || !row.Form) continue;
    if (!formsOf.has(row.Language_ID)) formsOf.set(row.Language_ID, CONCEPTS.map(() => []));
    formsOf.get(row.Language_ID)[index].push({ code: row.Form, loan: row.Loan === 'true' });
  }

  const plain = (text) => text.toUpperCase().replace(/[^A-Z]/g, '');
  const words = {};
  const counts = CONCEPTS.map(() => 0);
  for (const [languageId, lists] of [...listsOf].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const languageName = plain(names.get(languageId));
    const score = ({ id, exact }) => {
      const filled = formsOf.get(id)?.filter((forms) => forms.length > 0).length ?? 0;
      const listName = plain(id);
      const sameName = listName === languageName ? 6 : languageName.includes(listName) ? 4 : 0;
      return (PREFERRED_LISTS[languageId] === id ? 100 : 0) + filled * 2 + sameName + (exact ? 3 : 0);
    };
    const [best] = lists.sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1));
    const forms = formsOf.get(best.id);
    if (!forms) continue;
    const row = forms.map((options, index) => {
      // Inherited words say more about kinship than borrowed ones, and single ones read better
      const [pick] = [...options].sort(
        (a, b) => a.loan - b.loan || a.code.includes(' ') - b.code.includes(' '),
      );
      if (!pick || LEFT_OUT[languageId]?.includes(CONCEPTS[index][0])) return '';
      counts[index] += 1;
      return `${pick.loan ? '*' : ''}${respell(pick.code)}`;
    });
    if (row.some(Boolean)) words[languageId] = row.join('|');
  }

  assert.equal(words.stan1288.split('|')[0], 'dos');
  assert.equal(words.hawa1245.split('|')[0], 'lua');
  assert.ok(Object.keys(words).length > 5500, 'Too few languages with words');

  const json = JSON.stringify({ concepts: CONCEPTS.map(([id]) => id), words });
  await fs.writeFile(path.join(DATA_DIR, 'words.json'), json, 'utf8');
  console.log(`words.json: ${Object.keys(words).length} languages, ${json.length} characters`);
  CONCEPTS.forEach(([id], index) => console.log(`  - ${id}: ${counts[index]}`));
}

await main();
