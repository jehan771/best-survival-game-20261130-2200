// player.js — the castaway: movement, the axe swing, gathering,
// crafting, eating, and resting in a shelter.
import { clamp, dist } from './random.js';

export const AXE_RANGE = 78;
export const AXE_DAMAGE = 18;
export const AXE_COOLDOWN = 0.42;
export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;

export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: 'E', hint: 'firelight holds the wolves back' },
  trap: { wood: 4, stone: 0, label: 'Spike trap', key: 'F', hint: 'wolves that step on it are hurt' },
  shelter: { wood: 12, stone: 6, label: 'Shelter', key: 'B', hint: 'rest here at night to recover' },
};

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, walkPhase: 0, moving: false,
    hp: 100, maxHp: 100, hunger: 100, maxHunger: 100,
    wood: 0, stone: 0, berries: 0,
    swing: 0, swingAngle: 0, swingHit: false,
    hurtFlash: 0, dead: false,
  };
}

export function movePlayer(player, input, dt, world) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    player.x += mx * PLAYER_SPEED * dt;
    player.y += my * PLAYER_SPEED * dt;
    player.face = mx !== 0 ? Math.sign(mx) : player.face;
    player.walkPhase += dt * 11;
  }
  const clamped = world.clampToIsland(player.x, player.y, 30);
  player.x = clamped.x;
  player.y = clamped.y;
  // The pond is shallow: wading through it slows the player.
  const pond = world.pond;
  const px = (player.x - pond.x) / pond.rx;
  const py = (player.y - pond.y) / pond.ry;
  if (px * px + py * py < 1) {
    player.x -= mx * PLAYER_SPEED * dt * 0.45;
    player.y -= my * PLAYER_SPEED * dt * 0.45;
  }
}

// Start an axe swing toward a world point. Returns true when a swing began.
export function startSwing(player, tx, ty) {
  if (player.swing > 0 || player.dead) return false;
  player.swing = AXE_COOLDOWN;
  player.swingAngle = Math.atan2(ty - player.y, tx - player.x);
  player.swingHit = false;
  return true;
}

// Resolve the swing at its moment of impact. Hits the nearest resource or
// wolf inside range and a wide arc in front of the player.
export function resolveSwing(player, world, wolves, onEvent) {
  if (player.swingHit) return;
  player.swingHit = true;
  const reach = AXE_RANGE + 14;
  const cosArc = Math.cos(1.15); // ~66 degrees either side
  let best = null;
  let bestD = Infinity;
  const consider = (obj, kind) => {
    const d = dist(player.x, player.y, obj.x, obj.y);
    if (d > reach) return;
    const ang = Math.atan2(obj.y - player.y, obj.x - player.x);
    if (Math.cos(ang - player.swingAngle) < cosArc && d > 30) return;
    if (d < bestD) { bestD = d; best = { obj, kind }; }
  };
  for (const t of world.trees) if (t.hp > 0) consider(t, 'tree');
  for (const r of world.rocks) if (r.hp > 0) consider(r, 'rock');
  for (const b of world.bushes) if (b.hp > 0 && b.berries > 0) consider(b, 'bush');
  for (const w of wolves) if (w.hp > 0) consider(w, 'wolf');
  if (!best) {
    onEvent({ type: 'whiff', x: player.x + Math.cos(player.swingAngle) * 40, y: player.y + Math.sin(player.swingAngle) * 40 });
    return;
  }
  const { obj, kind } = best;
  if (kind === 'tree') {
    obj.hp -= 1;
    onEvent({ type: 'chop', x: obj.x, y: obj.y, kind: 'tree', felled: obj.hp <= 0 });
    if (obj.hp <= 0) {
      player.wood += 3;
      onEvent({ type: 'gain', text: '+3 wood', x: obj.x, y: obj.y - 30 });
    }
  } else if (kind === 'rock') {
    obj.hp -= 1;
    onEvent({ type: 'chop', x: obj.x, y: obj.y, kind: 'rock', broken: obj.hp <= 0 });
    if (obj.hp <= 0) {
      player.stone += 3;
      onEvent({ type: 'gain', text: '+3 stone', x: obj.x, y: obj.y - 30 });
    }
  } else if (kind === 'bush') {
    obj.berries = 0;
    obj.regrowIn = 30;
    player.berries += 2;
    onEvent({ type: 'pick', x: obj.x, y: obj.y });
    onEvent({ type: 'gain', text: '+2 berries', x: obj.x, y: obj.y - 26 });
  } else {
    obj.hp -= AXE_DAMAGE;
    onEvent({ type: 'hitWolf', x: obj.x, y: obj.y, wolf: obj });
    if (obj.hp <= 0) onEvent({ type: 'wolfDown', x: obj.x, y: obj.y, wolf: obj });
  }
}

export function canAfford(player, recipe) {
  return player.wood >= recipe.wood && player.stone >= recipe.stone;
}

// Build a structure at the player's feet. Returns a message for the HUD.
export function craft(player, world, key, onEvent) {
  const built = key === 'campfire' ? world.campfires : key === 'trap' ? world.traps : world.shelters;
  if (key === 'campfire' && world.campfires.length >= 3) return 'The isle holds only 3 campfires.';
  if (key === 'shelter' && world.shelters.length >= 1) return 'One shelter is enough.';
  if (key === 'trap' && world.traps.length >= 6) return 'No more traps fit here.';
  const recipe = RECIPES[key];
  if (!canAfford(player, recipe)) {
    return `Need ${recipe.wood} wood${recipe.stone ? ` + ${recipe.stone} stone` : ''} for a ${recipe.label.toLowerCase()}.`;
  }
  player.wood -= recipe.wood;
  player.stone -= recipe.stone;
  if (key === 'campfire') {
    world.campfires.push({ x: player.x + 34, y: player.y + 20, lit: true, flame: Math.random() * 6 });
    onEvent({ type: 'fire', x: player.x + 34, y: player.y + 20 });
    return 'Campfire lit — its light holds the wolves back.';
  }
  if (key === 'trap') {
    world.traps.push({ x: player.x + 30, y: player.y + 26, armed: true, broken: false });
    onEvent({ type: 'trap', x: player.x + 30, y: player.y + 26 });
    return 'Spike trap set. Lure a wolf onto it.';
  }
  world.shelters.push({ x: player.x + 44, y: player.y + 10, w: 86, h: 64 });
  onEvent({ type: 'shelter', x: player.x + 44, y: player.y + 10 });
  return 'Shelter raised — rest here at night (E).';
}

export function eatBerry(player) {
  if (player.berries <= 0) return 'No berries. Pick some from the bushes.';
  if (player.hunger >= player.maxHunger && player.hp >= player.maxHp) return 'Already full and hale.';
  player.berries -= 1;
  player.hunger = clamp(player.hunger + 28, 0, player.maxHunger);
  player.hp = clamp(player.hp + 4, 0, player.maxHp);
  return 'Ate a berry. +28 food, +4 health.';
}

// The shelter the player stands beside, if any.
export function shelterNear(player, world) {
  for (const s of world.shelters) {
    if (dist(player.x, player.y, s.x, s.y) < 78) return s;
  }
  return null;
}
