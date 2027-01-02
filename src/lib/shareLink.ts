import { copyToClipboard } from './exportUtils';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Opens the phone's share sheet where there is one; elsewhere copies the link. */
export async function shareLink(url: string, title: string): Promise<ShareResult> {
  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({ title, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyToClipboard(url)) ? 'copied' : 'failed';
}
