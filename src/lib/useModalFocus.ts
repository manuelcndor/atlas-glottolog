import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// Only the modal opened last reacts to Tab, in case one opens over another
const openModals: HTMLElement[] = [];

export function isTopModal(modal: HTMLElement | null): boolean {
  return modal !== null && openModals.at(-1) === modal;
}

/**
 * Keeps Tab inside an open modal and gives focus back to whatever had it once it closes.
 * The container needs tabIndex={-1} so it can take focus itself. `fallbackId` names the element
 * that gets focus when the previous one was removed meanwhile.
 */
export function useModalFocus(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  fallbackId?: string,
): void {
  useEffect(() => {
    const modal = ref.current;
    if (!active || !modal) return;

    const previous = document.activeElement;
    openModals.push(modal);
    if (!modal.contains(previous)) modal.focus({ preventScroll: true });

    function handleTab(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !modal || !isTopModal(modal)) return;
      const items = [...modal.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.getClientRects().length > 0,
      );
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      const current = document.activeElement;
      const outside = !modal.contains(current);
      if (event.shiftKey && (outside || current === first || current === modal)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || current === last)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleTab);
    return () => {
      document.removeEventListener('keydown', handleTab);
      openModals.splice(openModals.indexOf(modal), 1);
      // Leave focus alone if something else already took it
      const current = document.activeElement;
      const isFree = !current || current === document.body || modal.contains(current);
      if (!isFree) return;
      const target =
        previous instanceof HTMLElement && previous.isConnected && previous !== document.body
          ? previous
          : fallbackId
            ? document.getElementById(fallbackId)
            : null;
      target?.focus({ preventScroll: true });
    };
  }, [ref, active, fallbackId]);
}
