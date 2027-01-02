/**
 * What a shared link asks the landing page to show. Read once, when the page loads: the app then
 * keeps the address bar in step with its own state and drops what it does not know. Whoever
 * attends a one-time request (`kin`, `toGlobe`) clears it.
 */
export interface LandingLink {
  country: string | null;
  word: string | null;
  /** Glottocode whose threads to draw on the globe */
  kin: string | null;
  forest: boolean;
  /** The page still has to scroll down to the globe */
  toGlobe: boolean;
}

function readLandingLink(): LandingLink {
  if (typeof window === 'undefined') {
    return { country: null, word: null, kin: null, forest: false, toGlobe: false };
  }
  const params = new URLSearchParams(window.location.search);
  const read = (name: string, valid: RegExp) => {
    const value = params.get(name)?.trim() ?? '';
    return valid.test(value) ? value : null;
  };
  const country = read('country', /^[A-Za-z]{2}$/)?.toUpperCase() ?? null;
  const word = read('word', /^[a-z]{2,12}$/);
  const kin = read('kin', /^[a-z0-9]{4}\d{4}$/);
  return {
    country,
    word,
    kin,
    forest: params.get('view') === 'forest',
    toGlobe: Boolean(country || word || kin),
  };
}

export const LANDING_LINK = readLandingLink();

/** Link to the landing page with the given extras, in the reader's language. */
export function buildLandingUrl(lang: string, extras: Record<string, string>): string {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set('lang', lang);
  for (const [name, value] of Object.entries(extras)) url.searchParams.set(name, value);
  return url.toString();
}
