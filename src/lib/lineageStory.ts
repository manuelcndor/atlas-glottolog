import type { RootKind, TreeNode } from '../types/glottolog';
import { pluralRu, type UiLang } from './i18n';
import { getDisplayName } from './names';
import {
  byFamiliarity,
  collectLanguages,
  listNames,
  NUMBER_LOCALES,
  summarizeArrival,
  summarizeNode,
} from './nodeSummary';

export interface LineageStop {
  id: string;
  title: string;
  text: string;
}

const MAX_BRANCH_STOPS = 4;
const MIN_BRANCH_STOPS = 3;
/** Worth a stop on its own: a familiar name, or a split that leaves half of the languages behind */
const CLEAR_STOP = 1;
const FAINT_STOP = 0.4;

/**
 * Positions in the lineage where the tour pauses. Lineages run up to 27 levels deep, and most
 * steps split off next to nothing, so only the ones that change the picture are told.
 */
export function pickLineageStops(path: TreeNode[]): number[] {
  const last = path.length - 1;
  const languageIndex = path.findIndex((node) => node.l === 'l');
  const branches = path
    .map((node, index) => ({ node, index }))
    .filter(({ node, index }) => index > 0 && index < last && node.l === 'f')
    .map(({ node, index }) => ({
      index,
      score: Math.log2(path[index - 1].lc / Math.max(1, node.lc)) + (node.es ? 1.5 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  const chosen = branches.filter(
    ({ score }, rank) =>
      (rank < MAX_BRANCH_STOPS && score >= CLEAR_STOP) ||
      (rank < MIN_BRANCH_STOPS && score >= FAINT_STOP),
  );
  const stops = new Set([0, last, ...chosen.map(({ index }) => index)]);
  // On the way to a dialect, its language is always worth a stop
  if (languageIndex > 0) stops.add(languageIndex);
  return [...stops].sort((a, b) => a - b);
}

function tellBranch(node: TreeNode, previous: TreeNode, order: number, lang: UiLang): string {
  const pick = (en: string, es: string, ru: string) => (lang === 'es' ? es : lang === 'ru' ? ru : en);
  const format = (n: number) => new Intl.NumberFormat(NUMBER_LOCALES[lang]).format(n);
  const now = format(node.lc);
  const before = format(previous.lc);
  const languages = pick(
    `${now} ${node.lc === 1 ? 'language' : 'languages'}`,
    `${now} ${node.lc === 1 ? 'lengua' : 'lenguas'}`,
    `${now} ${pluralRu(node.lc, 'язык', 'языка', 'языков')}`,
  );
  const inside = new Set(collectLanguages(node).map((l) => l.id));
  const outside = collectLanguages(previous).filter((l) => !inside.has(l.id));

  const opening =
    node.k === 'Pseudo Family'
      ? pick(
          `A group of ${languages} whose exact place in the tree is not settled.`,
          `Un grupo de ${languages} cuyo lugar exacto en el árbol aún no está claro.`,
          `Группа, где ${languages}; их точное место на древе пока не установлено.`,
        )
      : node.lc === previous.lc
        ? pick(
            `The same ${languages} stay together.`,
            node.lc === 1 ? 'Sigue la misma lengua.' : `Las mismas ${languages} siguen juntas.`,
            `Состав тот же: ${languages}.`,
          )
        : order === 1
          ? pick(
              `Here a branch splits off with ${now} of those ${before} languages.`,
              `Aquí se separa una rama con ${now} de esas ${before} lenguas.`,
              `Здесь отделяется ветвь: ${languages} из ${before}.`,
            )
          : order % 2 === 1
            ? pick(
                `The group narrows: ${now} of those ${before} languages ${node.lc === 1 ? 'remains' : 'remain'}.`,
                `El grupo se estrecha: ${node.lc === 1 ? 'queda' : 'quedan'} ${now} de esas ${before} lenguas.`,
                `Группа сужается: ${languages} из ${before}.`,
              )
            : pick(
                `The branch divides again: from ${before} languages down to ${now}.`,
                `La rama vuelve a dividirse: de ${before} lenguas pasamos a ${now}.`,
                `Ветвь снова делится: было ${before}, остаётся ${languages}.`,
              );

  if (outside.length === 0) return opening;
  const alive = outside.filter((l) => l.aes !== 6).sort(byFamiliarity);
  if (alive.length === 0) {
    const allGone = outside.length === 1;
    return `${opening} ${pick(
      allGone ? 'The one left outside is already extinct.' : 'Those left outside are already extinct.',
      allGone ? 'La que quedó fuera ya se extinguió.' : 'Las que quedaron fuera ya se extinguieron.',
      allGone ? 'Оставшийся в стороне язык уже вымер.' : 'Оставшиеся в стороне языки уже вымерли.',
    )}`;
  }
  const names = listNames(alive.slice(0, 3), lang);
  const some = alive.length > 3;
  const leaving =
    order % 2 === 1
      ? pick(
          `${some ? 'Among those on other branches' : 'On other branches'}: ${names}.`,
          `Por otras ramas ${alive.length === 1 ? 'sigue' : 'siguen'}${some ? ', entre otras' : ''}: ${names}.`,
          `На других ветвях${some ? ', среди прочих' : ''}: ${names}.`,
        )
      : pick(
          `${some ? 'Among those left behind here' : 'Left behind here'}: ${names}.`,
          `Aquí ${alive.length === 1 ? 'se aparta' : 'se apartan'}${some ? ', entre otras' : ''}: ${names}.`,
          `Здесь отходят${some ? ', среди прочих' : ''}: ${names}.`,
        );
  return `${opening} ${leaving}`;
}

/** One title and a sentence or two for each stop; `lineage` starts at the family root. */
export function tellLineage(
  lineage: TreeNode[],
  stopIds: string[],
  rootKind: RootKind,
  lang: UiLang,
): LineageStop[] {
  const pick = (en: string, es: string, ru: string) => (lang === 'es' ? es : lang === 'ru' ? ru : en);
  const stops: LineageStop[] = [];
  let previous: TreeNode | null = null;
  for (const [order, id] of stopIds.entries()) {
    const index = lineage.findIndex((node) => node.id === id);
    if (index < 0) return [];
    const node = lineage[index];
    const path = lineage.slice(0, index + 1);
    const isLast = order === stopIds.length - 1;
    let text: string;
    if (index === 0 && node.l === 'f' && rootKind === 'family') {
      const count = new Intl.NumberFormat(NUMBER_LOCALES[lang]).format(node.lc);
      text = pick(
        `It all starts here: a common ancestor from which ${count} languages descend.`,
        `Todo empieza aquí: un antepasado común del que descienden ${count} lenguas.`,
        `Всё начинается здесь: от общего предка ${pluralRu(node.lc, 'произошёл', 'произошли', 'произошло')} ${count} ${pluralRu(node.lc, 'язык', 'языка', 'языков')}.`,
      );
    } else if (node.l === 'l' && index > 0) {
      const arrival = summarizeArrival(node, path, lang) || summarizeNode(node, path, rootKind, lang);
      text = `${isLast ? pick('We have arrived. ', 'Llegamos. ', 'Мы на месте. ') : ''}${arrival}`;
    } else if (node.l === 'f' && previous && !isLast) {
      text = tellBranch(node, previous, order, lang);
    } else {
      text = summarizeNode(node, path, rootKind, lang);
    }
    stops.push({ id, title: getDisplayName(node, lang), text });
    previous = node;
  }
  return stops;
}

/** Unhurried reading time, so the tour does not move on mid-sentence. */
export function readingTimeMs(stop: LineageStop): number {
  return Math.max(4500, 1800 + (stop.title.length + stop.text.length) * 55);
}
