import { ArrowRight, Share2, X } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import type { Kin } from '../../lib/globeKin';
import { getAesMeta } from '../../lib/theme';
import { CONCEPT_NAMES, getWord, type WordsData } from '../../lib/words';
import type { AesLevel, GlobeData } from '../../types/glottolog';
import { formatSpeakerLabel, isIsolate, nameOfItem, nameOfRoot } from './globeNames';

interface GlobeLanguagePanelProps {
  data: GlobeData;
  index: number;
  kin: Kin | null;
  kinFailed: boolean;
  words: WordsData | null;
  concept: string;
  onPick: (index: number) => void;
  onClose: () => void;
  onOpen: () => void;
  onShare: () => void;
}

/** What the threads on the globe are telling: who this language is related to, and how far. */
export function GlobeLanguagePanel({
  data,
  index,
  kin,
  kinFailed,
  words,
  concept,
  onPick,
  onClose,
  onOpen,
  onShare,
}: GlobeLanguagePanelProps) {
  const { lang, t, formatNumber } = useLang();
  const item = data.items[index];
  const name = nameOfItem(item, lang);
  const alone = isIsolate(item, data);
  const root = data.roots[item[2]];
  const aes = getAesMeta(item[5] as AesLevel, true, lang);
  const word = words ? getWord(words, item[0], concept) : null;
  const closest = kin?.relatives.slice(0, 3) ?? [];

  const relativeButton = (target: number, detail: string) => {
    const targetWord = words ? getWord(words, data.items[target][0], concept) : null;
    return (
      <button
        type="button"
        onClick={() => onPick(target)}
        className="group flex w-full cursor-pointer items-baseline gap-2 rounded-md py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
      >
        <span className="font-medium text-[#f1ece2] underline-offset-4 group-hover:underline">
          {nameOfItem(data.items[target], lang)}
        </span>
        {targetWord && <span className="font-serif-editorial text-[#e8b85c] italic">{targetWord.text}</span>}
        <span className="ml-auto shrink-0 text-xs text-[#93a0ae] tabular-nums">{detail}</span>
      </button>
    );
  };
  const km = (value: number) => `${formatNumber(Math.round(value))} km`;

  return (
    <div className="flex flex-1 flex-col" role="status">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif-editorial text-3xl leading-tight font-medium text-balance">{name}</h3>
          {name !== item[1] && <p className="mt-0.5 text-xs text-[#93a0ae] italic">{item[1]}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mt-1 -mr-1 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#a9b4c0] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#6eb4f7]"
          aria-label={t('Close', 'Cerrar', 'Закрыть')}
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      <p className="mt-2 text-sm text-[#c3ccd6]">
        {alone ? t('Language isolate', 'Lengua aislada', 'Изолированный язык') : nameOfRoot(root, lang)}
        {item[7] > 0 && item[5] !== 6 && <> · {formatSpeakerLabel(item[7], lang)}</>}
      </p>
      {aes && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#c3ccd6]">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: aes.color }} aria-hidden="true" />
          {aes.label}
        </p>
      )}

      {words && (
        <p className="mt-4 text-sm text-[#c3ccd6]">
          {word ? (
            <>
              {t(
                `“${CONCEPT_NAMES[concept].en}” sounds like`,
                `«${CONCEPT_NAMES[concept].es}» suena`,
                `«${CONCEPT_NAMES[concept].ru}» звучит`,
              )}{' '}
              <strong className="font-serif-editorial text-2xl font-medium text-[#e8b85c] italic">
                {word.text}
              </strong>
              {word.borrowed && ` (${t('borrowed', 'préstamo', 'заимствование')})`}
            </>
          ) : (
            t(
              'We have no recorded word for this one.',
              'No tenemos registrada esa palabra en esta lengua.',
              'Для этого языка такого слова у нас нет.',
            )
          )}
        </p>
      )}

      <div className="mt-5 border-t border-white/10 pt-4">
        {alone ? (
          <p className="text-sm leading-relaxed text-[#c3ccd6]">
            {t(
              'No thread leaves this light: nobody has found it a relative yet.',
              'De esta luz no sale ningún hilo: todavía nadie le ha encontrado parientes.',
              'От этого огонька не тянется ни одной нити: родственников ему пока не нашли.',
            )}
          </p>
        ) : kinFailed ? (
          <p className="text-sm text-[#c3ccd6]">
            {t(
              'Its relatives could not be loaded. Check your connection and try again.',
              'No se pudieron cargar sus parientes. Revisa tu conexión e inténtalo otra vez.',
              'Не удалось загрузить родственников. Проверьте соединение и попробуйте ещё раз.',
            )}
          </p>
        ) : !kin ? (
          <p className="text-sm text-[#93a0ae]">
            {t('Looking for its relatives…', 'Buscando a sus parientes…', 'Ищем родственников…')}
          </p>
        ) : kin.relatives.length === 0 ? (
          <p className="text-sm text-[#c3ccd6]">
            {t(
              'No relative of this language is known on the map.',
              'No se le conoce ningún pariente en el mapa.',
              'На карте нет ни одного известного родственника этого языка.',
            )}
          </p>
        ) : (
          <>
            {kin.farthest && (
              <>
                <p className="text-xs text-[#93a0ae]">
                  {t('Its farthest relative', 'Su pariente más lejano', 'Самый далёкий родственник')}
                </p>
                {relativeButton(kin.farthest.index, km(kin.farthest.km))}
              </>
            )}
            {closest.length > 0 && (
              <>
                <p className="mt-3 text-xs text-[#93a0ae]">
                  {t('The closest in the tree', 'Los más cercanos en el árbol', 'Ближайшие на древе')}
                </p>
                <ul>
                  {closest.map((link) => (
                    <li key={link.index}>{relativeButton(link.index, km(link.km))}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-3 text-xs leading-relaxed text-[#93a0ae]">
              {kin.threads.length < kin.relatives.length
                ? t(
                    `${formatNumber(kin.relatives.length)} relatives light up; ${kin.threads.length} of them get a thread.`,
                    `Se encienden sus ${formatNumber(kin.relatives.length)} parientes y ${kin.threads.length} llevan hilo.`,
                    `Светятся все родственники (${formatNumber(kin.relatives.length)}), нити ведут к ${kin.threads.length} из них.`,
                  )
                : t(
                    'Each thread ends at a relative.',
                    'Cada hilo termina en un pariente.',
                    'Каждая нить ведёт к родственнику.',
                  )}
            </p>
          </>
        )}
      </div>

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#f1ece2] px-4 text-sm font-medium whitespace-nowrap text-[#10161d] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
        >
          {t('See it in its tree', 'Ver en su árbol', 'Показать на древе')}
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onShare}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 px-4 text-sm font-medium text-[#f1ece2] hover:border-white/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
        >
          <Share2 className="h-4 w-4" />
          {t('Share', 'Compartir', 'Поделиться')}
        </button>
      </div>
    </div>
  );
}
