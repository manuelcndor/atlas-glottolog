import { useMemo } from 'react';
import { ChevronDown, Share2 } from 'lucide-react';
import { pluralRu, useLang } from '../../lib/i18n';
import { AES_META, formatCountryName, getAesMeta } from '../../lib/theme';
import type { AesLevel, GlobeData } from '../../types/glottolog';
import { GROUPS_WITHOUT_KINSHIP } from '../../lib/globeKin';
import { formatSpeakerLabel, isIsolate, nameOfItem, nameOfRoot } from './globeNames';

interface GlobeCountryPanelProps {
  data: GlobeData;
  byCountry: Map<string, number[]>;
  country: string | null;
  suggestions: string[];
  onCountry: (code: string) => void;
  onPick: (index: number) => void;
  onShare: () => void;
}

const LEVELS: AesLevel[] = [1, 2, 3, 4, 5, 6];
const LISTED = 5;

/** The languages of one country: how many, how related and how safe. */
export function GlobeCountryPanel({
  data,
  byCountry,
  country,
  suggestions,
  onCountry,
  onPick,
  onShare,
}: GlobeCountryPanelProps) {
  const { lang, t, formatNumber } = useLang();

  const options = useMemo(
    () =>
      [...byCountry.keys()]
        .map((code) => ({ code, name: formatCountryName(code, lang) }))
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [byCountry, lang],
  );

  const facts = useMemo(() => {
    const indices = country ? byCountry.get(country) : undefined;
    if (!indices) return null;
    const families = new Map<number, number>();
    const levels = new Array<number>(7).fill(0);
    let isolates = 0;
    for (const index of indices) {
      const item = data.items[index];
      if (isIsolate(item, data)) isolates += 1;
      else if (!GROUPS_WITHOUT_KINSHIP.has(data.roots[item[2]][0])) {
        families.set(item[2], (families.get(item[2]) ?? 0) + 1);
      }
      levels[item[5]] += 1;
    }
    return {
      total: indices.length,
      levels,
      isolates,
      families: [...families].sort((a, b) => b[1] - a[1]),
      fading: indices
        .filter((index) => data.items[index][5] >= 2 && data.items[index][5] <= 5)
        .length,
      listed: [...indices]
        .filter((index) => data.items[index][5] !== 6)
        .sort((a, b) => data.items[b][7] - data.items[a][7]),
    };
  }, [country, byCountry, data]);

  // Languages of one single country say more about it than Spanish or English would
  const own = facts ? facts.listed.filter((index) => data.items[index][10] === country) : [];
  const shown = (own.length > 0 ? own : (facts?.listed ?? [])).slice(0, LISTED);

  return (
    <div className="flex flex-1 flex-col">
      <h3 className="font-serif-editorial text-2xl leading-snug font-medium text-balance">
        {t('The languages of a country', 'Las lenguas de un país', 'Языки одной страны')}
      </h3>
      <div className="relative mt-3">
        <select
          value={country ?? ''}
          onChange={(event) => event.target.value && onCountry(event.target.value)}
          aria-label={t('Country', 'País', 'Страна')}
          className="h-11 w-full cursor-pointer appearance-none rounded-lg border border-white/20 bg-[#0f1822] pr-10 pl-3.5 text-base text-[#f1ece2] hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
        >
          <option value="" disabled>
            {t('Choose a country', 'Elige un país', 'Выберите страну')}
          </option>
          {options.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#a9b4c0]"
          aria-hidden="true"
        />
      </div>

      {!facts ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {suggestions.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onCountry(code)}
              className="h-9 cursor-pointer rounded-full border border-white/18 px-3.5 text-sm font-medium text-[#d5dce3] hover:border-white/45 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
            >
              {formatCountryName(code, lang)}
            </button>
          ))}
        </div>
      ) : (
        <div aria-live="polite" className="flex flex-1 flex-col">
          <p className="mt-5 flex items-baseline gap-2.5">
            <span className="font-serif-editorial text-5xl leading-none font-medium tabular-nums">
              {formatNumber(facts.total)}
            </span>
            <span className="text-sm text-[#c3ccd6]">
              {lang === 'ru'
                ? pluralRu(facts.total, 'язык', 'языка', 'языков')
                : t(
                    facts.total === 1 ? 'language' : 'languages',
                    facts.total === 1 ? 'lengua' : 'lenguas',
                    '',
                  )}
            </span>
          </p>

          <p className="mt-2 text-sm text-[#c3ccd6]">
            {lang === 'ru'
              ? `Семей: ${facts.families.length}. Языков без известных родственников: ${facts.isolates}.`
              : t(
                  `${facts.families.length} ${facts.families.length === 1 ? 'family' : 'families'} and ${facts.isolates} ${facts.isolates === 1 ? 'language' : 'languages'} with no known relatives.`,
                  `${facts.families.length} ${facts.families.length === 1 ? 'familia' : 'familias'} y ${facts.isolates} ${facts.isolates === 1 ? 'lengua' : 'lenguas'} sin parientes conocidos.`,
                  '',
                )}
          </p>

          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {LEVELS.filter((level) => facts.levels[level] > 0).map((level) => (
              <span
                key={level}
                style={{ flexGrow: facts.levels[level], backgroundColor: AES_META[level].dark }}
              />
            ))}
          </div>
          <p className="mt-2 text-sm text-[#c3ccd6]">
            {lang === 'ru'
              ? `Под угрозой: ${formatNumber(facts.fading)}. Вымерли: ${formatNumber(facts.levels[6])}.`
              : t(
                  `${formatNumber(facts.fading)} at risk and ${formatNumber(facts.levels[6])} already extinct.`,
                  `${formatNumber(facts.fading)} en riesgo y ${formatNumber(facts.levels[6])} ya ${facts.levels[6] === 1 ? 'extinta' : 'extintas'}.`,
                  '',
                )}
          </p>

          <p className="mt-5 text-xs text-[#93a0ae]">
            {own.length > 0
              ? t('Spoken only here', 'Se hablan solo aquí', 'Звучат только здесь')
              : t('The most spoken', 'Las más habladas', 'Самые распространённые')}
          </p>
          <ul className="mt-1">
            {shown.map((index) => {
              const item = data.items[index];
              const aes = getAesMeta(item[5] as AesLevel, true, lang);
              return (
                <li key={index}>
                  <button
                    type="button"
                    onClick={() => onPick(index)}
                    className="group flex w-full cursor-pointer items-center gap-2 rounded-md py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: aes?.color ?? '#8b97a6' }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-[#f1ece2] underline-offset-4 group-hover:underline">
                      {nameOfItem(item, lang)}
                    </span>
                    {item[7] > 0 && (
                      <span className="ml-auto shrink-0 text-xs text-[#93a0ae]">
                        {formatSpeakerLabel(item[7], lang)}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {facts.families.length > 1 && (
            <p className="mt-4 text-xs leading-relaxed text-[#93a0ae]">
              {t('Largest families: ', 'Familias con más lenguas: ', 'Крупнейшие семьи: ')}
              {facts.families
                .slice(0, 4)
                .map(([root, count]) => `${nameOfRoot(data.roots[root], lang)} (${count})`)
                .join(', ')}
              .
            </p>
          )}

          <button
            type="button"
            onClick={onShare}
            className="mt-auto inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg border border-white/20 px-4 text-sm font-medium text-[#f1ece2] hover:border-white/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
          >
            <Share2 className="h-4 w-4" />
            {t('Share this country', 'Compartir este país', 'Поделиться страной')}
          </button>
        </div>
      )}
    </div>
  );
}
