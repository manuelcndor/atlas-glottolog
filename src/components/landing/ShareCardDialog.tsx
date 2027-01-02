import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Link2, Share2, X } from 'lucide-react';
import { loadGlobe, loadTree } from '../../lib/dataClient';
import { buildLandingUrl } from '../../lib/deepLink';
import { copyToClipboard, sanitizeFilename } from '../../lib/exportUtils';
import { findKin } from '../../lib/globeKin';
import { pluralRu, useLang } from '../../lib/i18n';
import { getDisplayName } from '../../lib/names';
import { drawShareCard } from '../../lib/shareCard';
import { getMacroareaColor } from '../../lib/theme';
import { getAncestorPath } from '../../lib/treeUtils';
import { isTopModal, useModalFocus } from '../../lib/useModalFocus';
import type { TreeNode } from '../../types/glottolog';
import { formatSpeakerLabel, frameItems, isIsolate, nameOfItem } from './globeNames';

interface ShareCardDialogProps {
  languageId: string;
  rootId: string;
  onClose: () => void;
}

interface Card {
  url: string;
  file: File;
  title: string;
}

const MAX_THREADS = 70;
const MAX_LINEAGE = 4;

/** The family and the branches a reader may have heard of. */
function pickLineage(path: TreeNode[]): TreeNode[] {
  const branches = path.slice(0, -1);
  if (branches.length <= MAX_LINEAGE) return branches;
  const known = branches.slice(1).filter((node) => node.es);
  const middle = known.length > 0 ? known : branches.slice(1);
  return [branches[0], ...middle.slice(-(MAX_LINEAGE - 1))];
}

/** Draws the picture of a language and hands it over to share or keep. */
export default function ShareCardDialog({ languageId, rootId, onClose }: ShareCardDialogProps) {
  const { lang, t, formatNumber } = useLang();
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(dialogRef, true);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !isTopModal(dialogRef.current)) return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let url = '';
    const build = async () => {
      const data = await loadGlobe();
      const indexById = new Map(data.items.map((item, index) => [item[0], index]));
      const origin = indexById.get(languageId);
      if (origin === undefined) throw new Error('Language without a place on the map');
      const item = data.items[origin];
      const alone = isIsolate(item, data);
      const root = await loadTree(rootId, alone ? 'isolate' : 'family');
      const kin = alone ? null : findKin(root, languageId, data.items, indexById, MAX_THREADS);
      const relatives = kin?.relatives.length ?? 0;
      const name = nameOfItem(item, lang);

      const facts: string[] = [];
      if (item[5] === 6) facts.push(t('Extinct', 'Extinta', 'Вымер'));
      else if (item[7] > 0) {
        const speakers = formatSpeakerLabel(item[7], lang);
        facts.push(speakers.charAt(0).toUpperCase() + speakers.slice(1));
      }
      if (relatives === 0) {
        facts.push(
          t(
            'No known relative in the whole world',
            'Ningún pariente conocido en todo el mundo',
            'Ни одного известного родственника в мире',
          ),
        );
      } else {
        facts.push(
          lang === 'ru'
            ? `${formatNumber(relatives)} ${pluralRu(relatives, 'родственный язык', 'родственных языка', 'родственных языков')}`
            : t(
                `${formatNumber(relatives)} ${relatives === 1 ? 'related language' : 'related languages'}`,
                `${formatNumber(relatives)} ${relatives === 1 ? 'lengua emparentada' : 'lenguas emparentadas'}`,
                '',
              ),
        );
      }
      if (kin?.farthest && kin.farthest.km > 300) {
        const far = nameOfItem(data.items[kin.farthest.index], lang);
        const km = formatNumber(Math.round(kin.farthest.km / 10) * 10);
        facts.push(
          t(
            `The farthest: ${far}, ${km} km away`,
            `La más lejana: ${far}, a ${km} km`,
            `Самый далёкий: ${far}, ${km} км`,
          ),
        );
      }

      const canvas = document.createElement('canvas');
      await drawShareCard(canvas, {
        eyebrow: t('Every language, one living tree', 'Todas las lenguas, un árbol vivo', 'Все языки мира — в одном живом древе'),
        title: name,
        lineage: alone
          ? [t('Language isolate', 'Lengua aislada', 'Изолированный язык')]
          : pickLineage(getAncestorPath(root, languageId)).map((node) => getDisplayName(node, lang)),
        facts,
        footer: window.location.host,
        items: data.items,
        origin,
        threads: kin?.threads ?? [],
        labels: (kin?.named ?? []).slice(0, 9).map(({ index }) => ({
          index,
          text: nameOfItem(data.items[index], lang),
        })),
        view: frameItems(
          data.items,
          [origin, ...(kin?.threads ?? []).map((link) => link.index)],
          origin,
        ),
        colorOf: (entry) => getMacroareaColor(data.macroareas[entry[6]], true),
      });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('The picture could not be created');
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setCard({
        url,
        title: name,
        file: new File([blob], `${sanitizeFilename(name)}.png`, { type: 'image/png' }),
      });
    };
    setCard(null);
    setFailed(false);
    build().catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [languageId, rootId, lang, t, formatNumber]);

  const link = buildLandingUrl(lang, { kin: languageId });
  const canShareFile = Boolean(
    card && typeof navigator.canShare === 'function' && navigator.canShare({ files: [card.file] }),
  );

  const download = () => {
    if (!card) return;
    const anchor = document.createElement('a');
    anchor.href = card.url;
    anchor.download = card.file.name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  };
  const share = async () => {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], title: card.title, text: link });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      download();
    }
  };
  const copy = async () => {
    setNotice(
      (await copyToClipboard(link))
        ? t('Link copied', 'Enlace copiado', 'Ссылка скопирована')
        : t('The link could not be copied', 'No se pudo copiar el enlace', 'Не удалось скопировать ссылку'),
    );
  };

  const primary =
    'inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#f1ece2] px-4 text-sm font-medium whitespace-nowrap text-[#10161d] hover:bg-white disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]';
  const secondary =
    'inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-medium whitespace-nowrap text-[#f1ece2] hover:border-white/45 disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]';

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-card-title"
        tabIndex={-1}
        className="flex max-h-full w-full max-w-md flex-col rounded-2xl border border-white/12 bg-[#0c141d] p-4 text-[#f1ece2] shadow-2xl outline-none sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="share-card-title" className="font-serif-editorial text-xl font-medium">
            {t('A card to share', 'Una tarjeta para compartir', 'Открытка, чтобы поделиться')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#a9b4c0] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#6eb4f7]"
            aria-label={t('Close', 'Cerrar', 'Закрыть')}
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          {card ? (
            <img
              src={card.url}
              width={1080}
              height={1350}
              alt={t(
                `Card about ${card.title}, with threads to its relatives on a globe`,
                `Tarjeta sobre ${card.title}, con hilos hacia sus parientes en un globo`,
                `Открытка: ${card.title} и нити к родственникам на глобусе`,
              )}
              className="h-auto max-h-[62vh] w-auto max-w-full rounded-lg"
            />
          ) : (
            <p role="status" className="flex h-[50vh] items-center px-6 text-center text-sm text-[#a9b4c0]">
              {failed
                ? t(
                    'The card could not be drawn. Close it and try again.',
                    'No se pudo dibujar la tarjeta. Ciérrala e inténtalo otra vez.',
                    'Не удалось нарисовать открытку. Закройте окно и попробуйте ещё раз.',
                  )
                : t('Drawing the card…', 'Dibujando la tarjeta…', 'Рисуем открытку…')}
            </p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {canShareFile && (
            <button type="button" onClick={share} className={primary}>
              <Share2 className="h-4 w-4" />
              {t('Share', 'Compartir', 'Поделиться')}
            </button>
          )}
          <button
            type="button"
            onClick={download}
            disabled={!card}
            className={canShareFile ? secondary : primary}
          >
            <Download className="h-4 w-4" />
            {t('Download', 'Descargar', 'Скачать')}
          </button>
          <button type="button" onClick={copy} className={secondary}>
            <Link2 className="h-4 w-4" />
            {t('Copy link', 'Copiar enlace', 'Ссылка')}
          </button>
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-[#e8b85c]">
          {notice}
        </p>
      </div>
    </div>,
    document.body,
  );
}
