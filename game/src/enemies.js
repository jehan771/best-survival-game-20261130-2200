// enemies.js — the grey wolf pack. Wolves hunt after dark, circle the
// firelight instead of crossing it, and slink away at dawn.
import { dist, angleTo, clamp } from './random.js';

export const WOLF_SPEED = 118;
export const WOLF_BITE = 9;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_HP = 30;
export const FIRE_KEEP_OUT = 168; // wolves will not cross this close to a lit fire

export function makeWolf(x, y, day) {
  return {
    x, y, hp: WOLF_HP + (day - 1) * 6, maxHp: WOLF_HP + (day - 1) * 6,
    speed: WOLF_SPEED + (day - 1) * 7 + Math.random() * 14,
    biteIn: 0, stun: 0, growlIn: 1 + Math.random() * 3,
    walkPhase: Math.random() * 6, face: -1, circling: false,
    howl: Math.random() < 0.3,
  };
}

// How many wolves hunt on a given night.
export function wolvesForNight(day) {
  return 1 + day; // night 1: 2 wolves, night 2: 3, night 3: 4
}

export function spawnWolves(world, player, day, rand) {
  const count = wolvesForNight(day);
  const pack = [];
  for (let i = 0; i < count; i++) {
    const ang = rand() * Math.PI * 2;
    const r = Math.min(world.rx, world.ry) - 40;
    const x = world.cx + Math.cos(ang) * r;
    const y = world.cy + Math.sin(ang) * r;
    pack.push(makeWolf(x, y, day));
  }
  return pack;
}

function nearestFire(x, y, world) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const d = dist(x, y, f.x, f.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return { fire: best, d: bestD };
}

export function updateWolf(wolf, dt, player, world, onEvent) {
  wolf.biteIn -= dt;
  wolf.growlIn -= dt;
  if (wolf.stun > 0) {
    wolf.stun -= dt;
    return;
  }
  if (wolf.growlIn <= 0) {
    wolf.growlIn = 4 + Math.random() * 5;
    onEvent({ type: 'growl', x: wolf.x, y: wolf.y });
  }
  const dPlayer = dist(wolf.x, wolf.y, player.x, player.y);
  const { fire, d: dFire } = nearestFire(wolf.x, wolf.y, world);
  wolf.walkPhase += dt * 9;
  wolf.face = player.x >= wolf.x ? 1 : -1;

  // A wolf will not step inside a campfire's light — unless the player is
  // far from any fire, in which case it hunts freely.
  let tx = player.x;
  let ty = player.y;
  wolf.circling = false;
  if (fire && dFire < FIRE_KEEP_OUT + 40) {
    const dPlayerFire = dist(player.x, player.y, fire.x, fire.y);
    if (dPlayerFire > FIRE_KEEP_OUT) {
      // Player is outside the light: circle the fire, waiting.
      wolf.circling = true;
      const ang = angleTo(fire.x, fire.y, wolf.x, wolf.y) + dt * 0.55;
      tx = fire.x + Math.cos(ang) * (FIRE_KEEP_OUT + 14);
      ty = fire.y + Math.sin(ang) * (FIRE_KEEP_OUT + 14);
    } else {
      // Player shelters in the light: pace just outside it, lunging close.
      wolf.circling = true;
      const ang = angleTo(fire.x, fire.y, wolf.x, wolf.y) + dt * 0.35;
      const lunge = dPlayer < 130 ? 0.85 : 1;
      tx = fire.x + Math.cos(ang) * (FIRE_KEEP_OUT + 14) * lunge;
      ty = fire.y + Math.sin(ang) * (FIRE_KEEP_OUT + 14) * lunge;
    }
  }

  const dTarget = dist(wolf.x, wolf.y, tx, ty);
  if (dTarget > 4) {
    const step = Math.min(wolf.speed * dt, dTarget);
    wolf.x += ((tx - wolf.x) / dTarget) * step;
    wolf.y += ((ty - wolf.y) / dTarget) * step;
  }

  // Bite when close to the player.
  if (dPlayer < 30 && wolf.biteIn <= 0 && !player.dead) {
    wolf.biteIn = WOLF_BITE_COOLDOWN;
    onEvent({ type: 'bite', wolf, damage: WOLF_BITE });
  }

  // A spike trap snaps shut under a wolf that steps on it.
  for (const trap of world.traps) {
    if (!trap.armed || trap.broken) continue;
    if (dist(wolf.x, wolf.y, trap.x, trap.y) < 24) {
      trap.armed = false;
      trap.broken = true;
      wolf.hp -= 26;
      wolf.stun = 0.9;
      // Knock the wolf back off the spikes.
      const ang = angleTo(trap.x, trap.y, wolf.x, wolf.y);
      wolf.x += Math.cos(ang) * 34;
      wolf.y += Math.sin(ang) * 34;
      onEvent({ type: 'trapHit', x: trap.x, y: trap.y, wolf });
      if (wolf.hp <= 0) onEvent({ type: 'wolfDown', x: wolf.x, y: wolf.y, wolf });
    }
  }

  const clamped = world.clampToIsland(wolf.x, wolf.y, 24);
  wolf.x = clamped.x;
  wolf.y = clamped.y;
}

export function wolfIsAlive(wolf) {
  return wolf.hp > 0;
}
