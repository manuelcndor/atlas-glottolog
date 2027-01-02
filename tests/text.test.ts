import { describe, expect, test } from 'bun:test';
import { translateBranchName, translatePlaceLanguage } from '../src/lib/branchNames';
import { createRandom } from '../src/lib/forestLayout';
import { pluralRu } from '../src/lib/i18n';
import { dealQuizRound, QUIZ_LENGTH } from '../src/lib/kinshipQuiz';
import { getLanguageOfTheDay } from '../src/lib/languageOfTheDay';
import { suggestStartLanguages } from '../src/lib/startLanguages';

describe('Russian plurals', () => {
  test.each([
    [0, 'языков'],
    [1, 'язык'],
    [2, 'языка'],
    [4, 'языка'],
    [5, 'языков'],
    [11, 'языков'],
    [12, 'языков'],
    [14, 'языков'],
    [21, 'язык'],
    [22, 'языка'],
    [111, 'языков'],
    [112, 'языков'],
    [121, 'язык'],
    [1409, 'языков'],
  ])('%i %s', (count, word) => {
    expect(pluralRu(count, 'язык', 'языка', 'языков')).toBe(word);
  });
});

test('suggested languages start with the browser one and never repeat', () => {
  const ids = suggestStartLanguages('es', ['es-PE', 'en'], 'America/Lima').map(({ id }) => id);
  expect(ids[0]).toBe('stan1288');
  expect(ids).toHaveLength(5);
  expect(new Set(ids).size).toBe(5);
});

test('a quiz round mixes related and unrelated pairs without repeating any', () => {
  for (let i = 0; i < 200; i += 1) {
    const round = dealQuizRound([]);
    const related = round.filter((pair) => pair.shared).length;
    expect(new Set(round.map((pair) => pair.id)).size).toBe(QUIZ_LENGTH);
    expect(related).toBeGreaterThanOrEqual(2);
    expect(related).toBeLessThanOrEqual(4);
  }
});

describe('names that Glottolog only has in English', () => {
  test.each([
    ['Western Romance', 'Lenguas romances occidentales'],
    ['South Slavic', 'Lenguas eslavas meridionales'],
    ['Nothing Known Here', null],
  ])('branch %s', (name, expected) => {
    expect(translateBranchName(name, 'es')).toBe(expected);
  });

  test.each([
    ['Mitla Zapotec', 'Zapoteco de Mitla'],
    ['Puno Quechua', 'Quechua de Puno'],
    ['Isthmus Zapotec', 'Zapoteco del Istmo'],
    ['San Miguel El Grande Mixtec', 'Mixteco de San Miguel el Grande'],
    ['Northern Unheard Zapotec', null],
    ['Basque', null],
  ])('language %s', (name, expected) => {
    expect(translatePlaceLanguage(name)).toBe(expected);
  });
});

test('the language of the day lasts the whole day and changes the next one', () => {
  const morning = getLanguageOfTheDay(new Date(2027, 0, 2, 0, 5));
  expect(getLanguageOfTheDay(new Date(2027, 0, 2, 23, 55))).toBe(morning);
  expect(getLanguageOfTheDay(new Date(2027, 0, 3, 0, 5))).not.toBe(morning);
});

test('a tree of the forest keeps its shape between visits', () => {
  const draw = (seed: string) => Array.from({ length: 5 }, createRandom(seed));
  expect(draw('quec1387')).toEqual(draw('quec1387'));
  expect(draw('quec1387')).not.toEqual(draw('basq1248'));
});
