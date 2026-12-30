/** Rough character widths in ems for display headlines across EN / ES / RU / CJK. */
const LETTER_WIDTHS: ReadonlyArray<[RegExp, number]> = [
  [/[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/, 1],
  [/[\sijlfrtI.,'’:!-—]/, 0.32],
  [/[mwMWжмфшщыюЖМФШЩЫЮ]/, 0.82],
  [/\p{Lu}/u, 0.66],
];

const estimateEms = (line: string): number =>
  Array.from(line).reduce(
    (sum, letter) =>
      sum + (LETTER_WIDTHS.find(([pattern]) => pattern.test(letter))?.[1] ?? 0.55),
    0,
  );

const widest = (lines: ReadonlyArray<string>, indent: number): number =>
  Math.max(...lines.map((line, index) => estimateEms(line) + (index > 0 ? indent : 0)));

/**
 * Scales a translated multi-line display headline so it stays balanced relative
 * to the English reference layout (including wide Cyrillic characters).
 */
export function fitLines(
  lines: ReadonlyArray<string>,
  englishReference: ReadonlyArray<string>,
  indentEms = 0,
): number {
  const refW = widest(englishReference, indentEms);
  const curW = widest(lines, indentEms);
  if (curW <= 0 || refW <= 0) return 1;
  const ratio = refW / curW;
  return ratio < 1 ? Math.max(0.68, Number((ratio * 0.95).toFixed(3))) : 1;
}
