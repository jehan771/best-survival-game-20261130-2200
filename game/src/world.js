// world.js — Emberfall Isle itself: a seeded island, its resources, and
// the day/night clock. Everything the game places comes from one seed.
import { mulberry32, range, rangeInt, clamp } from './random.js';

export const ISLAND_W = 2400;
export const ISLAND_H = 1600;
export const DAY_LENGTH = 120; // seconds per full day (75 day + 45 night)
export const DAY_FRACTION = 0.62; // portion of the day that is daylight
export const WIN_DAY = 4; // survive until the dawn of day 4

export function makeWorld(seed) {
  const rand = mulberry32(seed);
  const cx = ISLAND_W / 2;
  const cy = ISLAND_H / 2;
  const rx = ISLAND_W / 2 - 60;
  const ry = ISLAND_H / 2 - 60;

  const inside = (x, y, margin) => {
    const nx = (x - cx) / (rx - (margin || 0));
    const ny = (y - cy) / (ry - (margin || 0));
    return nx * nx + ny * ny < 1;
  };

  const scatter = (count, minR, margin) => {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < count * 40) {
      const x = range(rand, 90, ISLAND_W - 90);
      const y = range(rand, 90, ISLAND_H - 90);
      if (!inside(x, y, margin)) continue;
      if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < minR)) continue;
      // Keep the landing beach clear in the south-west corner.
      if (x < 420 && y > ISLAND_H - 420) continue;
      pts.push({ x, y });
    }
    return pts;
  };

  const trees = scatter(46, 90, 90).map((p) => ({
    kind: 'tree', x: p.x, y: p.y, hp: 3, maxHp: 3,
    lean: range(rand, -0.12, 0.12), size: range(rand, 0.9, 1.25),
    hue: rangeInt(rand, 0, 2),
  }));
  const rocks = scatter(22, 80, 80).map((p) => ({
    kind: 'rock', x: p.x, y: p.y, hp: 3, maxHp: 3,
    size: range(rand, 0.85, 1.3), shade: rangeInt(rand, 0, 2),
  }));
  const bushes = scatter(16, 85, 80).map((p) => ({
    kind: 'bush', x: p.x, y: p.y, hp: 1, maxHp: 1, berries: 2,
    regrowIn: 0, size: range(rand, 0.9, 1.2),
  }));
  const flowers = scatter(60, 30, 60).map((p) => ({
    x: p.x, y: p.y, petal: rangeInt(rand, 0, 3), phase: range(rand, 0, 6.28),
  }));
  const pebbles = scatter(50, 26, 50).map((p) => ({
    x: p.x, y: p.y, r: range(rand, 2, 5),
  }));

  // One still pond, north-east of centre, ringed by sand.
  const pond = { x: cx + 620, y: cy - 380, rx: 190, ry: 120 };

  return {
    seed, cx, cy, rx, ry, pond,
    trees, rocks, bushes, flowers, pebbles,
    campfires: [], traps: [], shelters: [],
    inside,
    clampToIsland(x, y, margin) {
      const m = margin || 26;
      const nx = clamp((x - cx) / (rx - m), -1, 1);
      const ny = clamp((y - cy) / (ry - m), -1, 1);
      const len = Math.hypot(nx, ny);
      if (len <= 1) return { x, y };
      const s = 1 / len;
      return { x: cx + nx * s * (rx - m), y: cy + ny * s * (ry - m) };
    },
  };
}

// --- the clock ------------------------------------------------------------

// time is seconds since the morning of day 1. Returns the current day
// (1-based), the fraction through that day, and the light level 0..1
// (1 = noon, 0 = deep night).
export function clockOf(time) {
  const day = Math.floor(time / DAY_LENGTH) + 1;
  const frac = (time % DAY_LENGTH) / DAY_LENGTH;
  let light;
  if (frac < DAY_FRACTION) {
    // Morning brightens, noon is brightest, afternoon softens.
    const p = frac / DAY_FRACTION;
    light = 0.85 + 0.15 * Math.sin(p * Math.PI);
  } else if (frac < DAY_FRACTION + 0.08) {
    const p = (frac - DAY_FRACTION) / 0.08;
    light = 0.85 * (1 - p) + 0.12 * p;
  } else if (frac < 0.94) {
    light = 0.12;
  } else {
    const p = (frac - 0.94) / 0.06;
    light = 0.12 + 0.73 * p;
  }
  return { day, frac, light, isNight: frac >= DAY_FRACTION + 0.08 && frac < 0.94, isDawn: frac >= 0.94 };
}

export function phaseName(clock) {
  if (clock.isDawn) return 'Dawn';
  if (clock.isNight) return 'Night';
  if (clock.frac >= DAY_FRACTION) return 'Dusk';
  if (clock.frac < 0.12) return 'Morning';
  if (clock.frac < 0.4) return 'Midday';
  return 'Afternoon';
}
