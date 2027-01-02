import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, Globe, Share2, X } from 'lucide-react';
import { loadTree } from '../../lib/dataClient';
import { useLang } from '../../lib/i18n';
import { getDisplayName, getLocalizedName } from '../../lib/names';
import { summarizeNode } from '../../lib/nodeSummary';
import { suggestStartLanguages, type StartLanguage } from '../../lib/startLanguages';
import { getAncestorPath } from '../../lib/treeUtils';
import type { RootKind, TreeNode } from '../../types/glottolog';

const ShareCardDialog = lazy(() => import('./ShareCardDialog'));

const QUIET_BUTTON =
  'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[#b45309] hover:bg-[#b45309]/10 focus-visible:outline-2 focus-visible:outline-[#b45309] dark:text-[#e8b85c] dark:hover:bg-[#e8b85c]/12 dark:focus-visible:outline-[#e8b85c]';

interface StartWithYourLanguageProps {
  kindOf: (rootId: string) => RootKind;
  onOpen: (familyId: string, languageId: string, growLineage: boolean) => void;
  onOpenSearch: () => void;
  /** Missing where the globe cannot be drawn */
  onShowOnGlobe?: (languageId: string) => void;
}

interface Loaded {
  id: string;
  kind: RootKind;
  path: TreeNode[];
}

/** Below this size a branch gathers close relatives, already named in the summary. */
const DISTANT_BRANCH_MIN = 40;

/** Most spoken languages of the family that split off earliest from this one's line. */
function findDistantRelatives(path: TreeNode[], limit = 3): TreeNode[] {
  // The first splits can lead only to extinct languages (Anatolian), so go down until one does not
  for (let i = 0; i < path.length - 2; i += 1) {
    if (i > 0 && path[i].lc <= DISTANT_BRANCH_MIN) break;
    const found: TreeNode[] = [];
    const visit = (node: TreeNode) => {
      if (node.l === 'l' && node.es && node.sp && node.aes !== 6) found.push(node);
      else if (node.l === 'f') node.ch?.forEach(visit);
    };
    path[i].ch?.filter((child) => child.id !== path[i + 1].id).forEach(visit);
    if (found.length > 0) {
      return found.sort((a, b) => (b.sp ?? 0) - (a.sp ?? 0)).slice(0, limit);
    }
  }
  return [];
}

/** The family, its best-known branches and the language itself. */
function pickSteps(path: TreeNode[]): TreeNode[] {
  if (path.length <= 4) return path;
  const middle = path.slice(1, -1);
  const known = middle.filter((node) => node.es && node.lc >= 10);
  const chosen = known.length > 0 ? known : middle;
  const steps = chosen.length <= 2 ? chosen : [chosen[0], chosen[chosen.length - 1]];
  return [path[0], ...steps, path[path.length - 1]];
}

export function StartWithYourLanguage({
  kindOf,
  onOpen,
  onOpenSearch,
  onShowOnGlobe,
}: StartWithYourLanguageProps) {
  const { lang, t } = useLang();
  const [chosen, setChosen] = useState<StartLanguage | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const requestRef = useRef(0);

  const suggestions = useMemo(() => {
    let timeZone = '';
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    } catch {
      // Without a time zone the list falls back to world languages
    }
    const browserLangs = navigator.languages?.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    return suggestStartLanguages(lang, browserLangs, timeZone);
  }, [lang]);

  useEffect(() => () => void (requestRef.current += 1), []);

  const choose = (language: StartLanguage) => {
    const request = (requestRef.current += 1);
    if (chosen?.id === language.id && !failed) {
      setChosen(null);
      return;
    }
    setChosen(language);
    setFailed(false);
    const kind = kindOf(language.rootId);
    loadTree(language.rootId, kind)
      .then((root) => {
        if (request !== requestRef.current) return;
        const path = getAncestorPath(root, language.id);
        if (path.length === 0) setFailed(true);
        else setLoaded({ id: language.id, kind, path });
      })
      .catch(() => request === requestRef.current && setFailed(true));
  };

  const ready = chosen && loaded?.id === chosen.id ? loaded : null;
  const node = ready?.path[ready.path.length - 1];
  const distant = ready ? findDistantRelatives(ready.path) : [];
  const distantNames = new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(
    distant.map((n) => {
      const localized = getLocalizedName(n, lang);
      return localized ? localized.charAt(0).toLowerCase() + localized.slice(1) : n.n;
    }),
  );
  const canGrow = Boolean(ready && ready.path.length > 1);

  return (
    <section aria-labelledby="start-language-title" className="w-full max-w-xl">
      <h2
        id="start-language-title"
        className="font-serif-editorial text-lg font-medium text-[#1c1b18] dark:text-[#f6f1e7]"
      >
        {t('Start with your language', 'Empieza por tu lengua', 'Начните со своего языка')}
      </h2>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {suggestions.map((language) => {
          const active = chosen?.id === language.id;
          return (
            <button
              key={language.id}
              type="button"
              onClick={() => choose(language)}
              aria-expanded={active}
              aria-controls="start-language-card"
              className={`inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] dark:focus-visible:outline-[#e8b85c] ${
                active
                  ? 'border-[#b45309] bg-[#b45309] text-white dark:border-[#e8b85c] dark:bg-[#e8b85c] dark:text-[#14100a]'
                  : 'border-[#1c1b18]/20 bg-white/70 text-[#1c1b18] hover:border-[#b45309] dark:border-white/20 dark:bg-white/[0.06] dark:text-[#f6f1e7] dark:hover:border-[#e8b85c]'
              }`}
            >
              {language.name[lang]}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex h-10 cursor-pointer items-center rounded-full px-3 text-sm font-medium text-[#b45309] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#b45309] dark:text-[#e8b85c] dark:focus-visible:outline-[#e8b85c]"
        >
          {t('Another one…', 'Otra…', 'Другой…')}
        </button>
      </div>

      <div id="start-language-card" aria-live="polite">
        {chosen && (
          <div className="relative mt-3 rounded-2xl border border-[#1c1b18]/15 bg-white/80 p-4 pr-11 text-[#1c1b18] backdrop-blur-sm sm:p-5 sm:pr-12 dark:border-white/15 dark:bg-[#0b0f14]/90 dark:text-[#f6f1e7]">
            <button
              type="button"
              onClick={() => {
                requestRef.current += 1;
                setChosen(null);
              }}
              className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6e675b] hover:text-[#1c1b18] dark:text-[#98a2a8] dark:hover:text-white"
              aria-label={t('Close', 'Cerrar', 'Закрыть')}
            >
              <X className="h-4 w-4" />
            </button>

            {failed ? (
              <p className="text-sm leading-relaxed">
                {t(
                  'It could not be loaded. Check your connection and tap the language again.',
                  'No se pudo cargar. Revisa tu conexión y pulsa la lengua otra vez.',
                  'Не удалось загрузить. Проверьте соединение и нажмите на язык ещё раз.',
                )}
              </p>
            ) : !ready || !node ? (
              <p className="text-sm text-[#6e675b] dark:text-[#98a2a8]">
                {t('Looking for its roots…', 'Buscando sus raíces…', 'Ищем корни…')}
              </p>
            ) : (
              <>
                {canGrow && (
                  <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-[#6e675b] dark:text-[#a6aeb4]">
                    {pickSteps(ready.path).map((step, index, steps) => (
                      <li key={step.id} className="inline-flex items-center gap-1">
                        <span
                          className={
                            index === steps.length - 1
                              ? 'font-semibold text-[#b45309] dark:text-[#e8b85c]'
                              : undefined
                          }
                        >
                          {step.id === chosen.id ? chosen.name[lang] : getDisplayName(step, lang)}
                        </span>
                        {index < steps.length - 1 && (
                          <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                <p className={`text-sm leading-relaxed ${canGrow ? 'mt-2' : ''}`}>
                  {summarizeNode(node, ready.path, ready.kind, lang)}
                </p>
                {distant.length > 0 && (
                  <p className="mt-2 text-sm leading-relaxed">
                    <strong className="font-semibold">
                      {t('And far away in the same family:', 'Y muy lejos, en la misma familia:', 'А далеко, в той же семье:')}
                    </strong>{' '}
                    {distantNames}.
                  </p>
                )}
                <div className="mt-3.5 flex flex-wrap items-center gap-x-1 gap-y-2">
                  <button
                    type="button"
                    onClick={() => onOpen(chosen.rootId, chosen.id, canGrow)}
                    className="mr-1 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#1c1b18] px-4.5 text-sm font-medium text-[#faf7f0] hover:bg-[#2e2c27] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] dark:bg-[#f6f1e7] dark:text-[#12191d] dark:hover:bg-white dark:focus-visible:outline-[#e8b85c]"
                  >
                    {canGrow
                      ? t('Watch its branch grow in 3D', 'Ver crecer su rama en 3D', 'Смотреть, как растёт его ветвь')
                      : t('See it in 3D', 'Verla en 3D', 'Открыть в 3D')}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {onShowOnGlobe && (
                    <button
                      type="button"
                      onClick={() => onShowOnGlobe(chosen.id)}
                      className={QUIET_BUTTON}
                    >
                      <Globe className="h-4 w-4" />
                      {t('On the globe', 'En el globo', 'На глобусе')}
                    </button>
                  )}
                  <button type="button" onClick={() => setSharing(true)} className={QUIET_BUTTON}>
                    <Share2 className="h-4 w-4" />
                    {t('Share', 'Compartir', 'Поделиться')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {sharing && chosen && (
        <Suspense fallback={null}>
          <ShareCardDialog
            languageId={chosen.id}
            rootId={chosen.rootId}
            onClose={() => setSharing(false)}
          />
        </Suspense>
      )}
    </section>
  );
}
