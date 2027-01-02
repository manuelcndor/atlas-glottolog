import { CURATED_DISCOVERIES, type CuratedDiscovery } from './curatedDiscoveries';

const DAY_MS = 86_400_000;

/** The same language for everyone whose calendar shows the same date, and a new one each day. */
export function getLanguageOfTheDay(date = new Date()): CuratedDiscovery {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
  return CURATED_DISCOVERIES[day % CURATED_DISCOVERIES.length];
}
