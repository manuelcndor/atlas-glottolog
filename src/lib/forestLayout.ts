import type { RootSummary } from '../types/glottolog';

export interface ForestTree {
  id: string;
  /** Place on the ground */
  x: number;
  z: number;
  /** Crown radius, half-height and height of its center */
  radius: number;
  rise: number;
  height: number;
}

const X_PER_DEGREE = 0.62;
const Z_PER_DEGREE = 0.78;
/** Meridian that splits the map, in the emptiest part of the Pacific */
const MAP_WEST = -169;
const RELAX_STEPS = 90;

/** Flat map: east is +x, south is +z. */
export function toForestGround(lat: number, lon: number): [x: number, z: number] {
  const shifted = lon < MAP_WEST ? lon + 360 : lon;
  return [(shifted - 11) * X_PER_DEGREE, -(lat - 12) * Z_PER_DEGREE];
}

export function crownRadius(languages: number): number {
  return 0.5 + 0.42 * Math.pow(Math.max(1, languages), 0.43);
}

/** One tree per family or isolate whose place is known, near its home and without treading on its neighbours. */
export function layoutForest(roots: RootSummary[]): ForestTree[] {
  const trees = roots
    .filter((root) => root.kind !== 'special' && root.lat != null && root.lon != null)
    .map((root) => {
      const [x, z] = toForestGround(root.lat!, root.lon!);
      const radius = crownRadius(root.languageCount);
      const rise = radius * 0.72;
      return { id: root.id, x, z, radius, rise, height: 0.7 + radius * 1.15 + rise * 0.5 };
    })
    // Big trees hold their ground and push the small ones aside
    .sort((a, b) => b.radius - a.radius);

  for (let step = 0; step < RELAX_STEPS; step += 1) {
    let moved = false;
    for (let i = 0; i < trees.length; i += 1) {
      const a = trees[i];
      for (let j = i + 1; j < trees.length; j += 1) {
        const b = trees[j];
        const room = (a.radius + b.radius) * 0.94 + 0.12;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        if (Math.abs(dx) >= room || Math.abs(dz) >= room) continue;
        let distance = Math.hypot(dx, dz);
        if (distance >= room) continue;
        if (distance < 0.001) {
          // Same spot: part ways in a direction that does not change between visits
          dx = Math.cos(j * 2.4);
          dz = Math.sin(j * 2.4);
          distance = 1;
        }
        const push = ((room - Math.min(distance, room)) / distance) * 0.55;
        const shareOfA = (b.radius * b.radius) / (a.radius * a.radius + b.radius * b.radius);
        a.x -= dx * push * shareOfA;
        a.z -= dz * push * shareOfA;
        b.x += dx * push * (1 - shareOfA);
        b.z += dz * push * (1 - shareOfA);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return trees;
}

/** Repeatable random numbers, so a tree keeps its shape between visits. */
export function createRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
