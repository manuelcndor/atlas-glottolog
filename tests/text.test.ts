import { describe, expect, test } from 'bun:test';
import { pluralRu } from '../src/lib/i18n';
import { dealQuizRound, QUIZ_LENGTH } from '../src/lib/kinshipQuiz';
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
