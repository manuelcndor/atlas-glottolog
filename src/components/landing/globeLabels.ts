import * as THREE from 'three';

export interface GlobeLabel {
  /** Position in the globe's list */
  index: number;
  text: string;
  color: string;
  /** Shown when the pointer rests on the label */
  hint?: string;
  /** Placed first and never left out for lack of room */
  pinned?: boolean;
}

export interface LabelLayer {
  set: (labels: GlobeLabel[]) => void;
  place: (toScreen: (index: number, out: THREE.Vector3) => boolean, width: number, height: number) => void;
  dispose: () => void;
}

interface Entry {
  label: GlobeLabel;
  el: HTMLButtonElement;
  width: number;
  shown: boolean;
  /** Written on the left of its light because the right was taken */
  flipped: boolean;
}

const LABEL_HEIGHT = 22;
const POOL_LIMIT = 600;
const NARROW = 640;

/** Names floating over the globe. They give way to each other as it turns. */
export function createLabelLayer(
  container: HTMLElement,
  onPick: (index: number) => void,
): LabelLayer {
  const layer = document.createElement('div');
  layer.className = 'pointer-events-none absolute inset-0 overflow-hidden';
  container.append(layer);
  let entries: Entry[] = [];
  const point = new THREE.Vector3();

  const onClick = (event: MouseEvent) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (el) onPick(Number(el.dataset.index));
  };
  layer.addEventListener('click', onClick);

  return {
    set(labels) {
      layer.replaceChildren();
      entries = labels.slice(0, POOL_LIMIT).map((label) => {
        const el = document.createElement('button');
        el.type = 'button';
        // The panel offers the same languages to the keyboard; hundreds of stops here would not help
        el.tabIndex = -1;
        el.dataset.index = String(label.index);
        el.className = `globe-label${label.pinned ? ' globe-label-pinned' : ''}`;
        el.style.setProperty('--dot', label.color);
        el.textContent = label.text;
        if (label.hint) el.title = label.hint;
        layer.append(el);
        return { label, el, width: 0, shown: false, flipped: false };
      });
      // Measured in one go, so the browser lays them out only once
      for (const entry of entries) entry.width = entry.el.offsetWidth;
    },
    place(toScreen, width, height) {
      const limit = width < NARROW ? 14 : 44;
      const placed: [number, number, number, number][] = [];
      for (const entry of entries) {
        let visible = false;
        if ((entry.label.pinned || placed.length < limit) && toScreen(entry.label.index, point)) {
          const top = point.y - LABEL_HEIGHT / 2;
          const bottom = top + LABEL_HEIGHT;
          // Labels already on screen keep their place a little longer, or they would flicker
          const gap = entry.shown ? 1 : 6;
          const findRoom = (flipped: boolean): number | null => {
            const left = flipped ? point.x - 7 - entry.width : point.x + 7;
            const right = left + entry.width;
            if (left < 4 || right > width - 4 || top < 4 || bottom > height - 4) return null;
            const blocked = placed.some(
              ([l, t, r, b]) => left < r + gap && right > l - gap && top < b + gap && bottom > t - gap,
            );
            return blocked ? null : left;
          };
          let left = findRoom(entry.flipped);
          if (left === null) {
            left = findRoom(!entry.flipped);
            if (left !== null) entry.flipped = !entry.flipped;
          }
          if (left !== null) {
            visible = true;
            placed.push([left, top, left + entry.width, bottom]);
            entry.el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
          }
        }
        if (visible !== entry.shown) {
          entry.shown = visible;
          entry.el.classList.toggle('is-shown', visible);
        }
      }
    },
    dispose() {
      layer.removeEventListener('click', onClick);
      layer.remove();
    },
  };
}
