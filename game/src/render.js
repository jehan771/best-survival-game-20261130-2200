// render.js — every pixel of Emberfall Isle is drawn in code: the island,
// its pines and boulders, the castaway, the wolves, firelight and night.
import { clamp, dist } from './random.js';
import { clockOf, phaseName } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const TREE_GREENS = ['#2e6b34', '#357a3a', '#2a5f30'];
const TREE_DARK = '#1e4d24';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawIsland(ctx, world, time, cam) {
  const { light } = clockOf(time);
  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sea.addColorStop(0, '#1d6f8f');
  sea.addColorStop(1, '#155a75');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sand rim, then grass.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = '#e0c078';
  ellipse(ctx, world.cx, world.cy, world.rx, world.ry);
  ctx.fillStyle = '#79a854';
  ellipse(ctx, world.cx, world.cy, world.rx - 34, world.ry - 34);
  // Grass patches for texture.
  ctx.fillStyle = '#6f9c4a';
  for (let i = 0; i < 40; i++) {
    const a = i * 2.39996;
    const r = (i % 7) * 0.11 + 0.12;
    ellipse(ctx, world.cx + Math.cos(a) * world.rx * r * 1.6, world.cy + Math.sin(a) * world.ry * r * 1.6, 120 + (i % 5) * 30, 70 + (i % 3) * 22);
  }
  // Pond.
  ctx.fillStyle = '#3f8fb5';
  ellipse(ctx, world.pond.x, world.pond.y, world.pond.rx, world.pond.ry);
  ctx.fillStyle = '#57a8cc';
  ellipse(ctx, world.pond.x - 18, world.pond.y - 12, world.pond.rx - 34, world.pond.ry - 26);
  ctx.fillStyle = '#e0c078';
  ctx.strokeStyle = '#e0c078';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx + 4, world.pond.ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Pebbles and flowers (ground detail, drawn under everything).
  ctx.fillStyle = '#8d8578';
  for (const p of world.pebbles) circle(ctx, p.x, p.y, p.r);
  const petalColors = ['#e86a7a', '#f2d06b', '#e8e8f0', '#d98ae0'];
  for (const f of world.flowers) {
    ctx.fillStyle = petalColors[f.petal];
    circle(ctx, f.x, f.y, 3.4);
    ctx.fillStyle = '#f7e14a';
    circle(ctx, f.x, f.y, 1.6);
  }

  // Resources and structures are drawn sorted by y so nearer things overlap.
  const drawables = [];
  for (const t of world.trees) if (t.hp > 0) drawables.push({ y: t.y, fn: () => drawTree(ctx, t) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, fn: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, time) });
  for (const s of world.shelters) drawables.push({ y: s.y + 20, fn: () => drawShelter(ctx, s) });
  for (const t of world.traps) drawables.push({ y: t.y, fn: () => drawTrap(ctx, t) });
  for (const f of world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  ctx.restore();
  return light;
}

function drawTree(ctx, t) {
  const s = t.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, t.x + 4, t.y + 6, 26 * s, 9 * s);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(t.x - 5 * s, t.y - 26 * s, 10 * s, 30 * s);
  const green = TREE_GREENS[t.hue];
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.moveTo(t.x + t.lean * 30, t.y - 96 * s);
  ctx.lineTo(t.x - 34 * s, t.y - 18 * s);
  ctx.lineTo(t.x + 34 * s, t.y - 18 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TREE_DARK;
  ctx.beginPath();
  ctx.moveTo(t.x + t.lean * 30, t.y - 78 * s);
  ctx.lineTo(t.x - 24 * s, t.y - 8 * s);
  ctx.lineTo(t.x + 24 * s, t.y - 8 * s);
  ctx.closePath();
  ctx.fill();
  // Damage shows as a chopped notch.
  if (t.hp < t.maxHp) {
    ctx.fillStyle = '#e8d8a8';
    ctx.fillRect(t.x - 6 * s, t.y - 16 * s, 12 * s, 8 * s);
    ctx.fillStyle = '#3a2a16';
    ctx.font = `bold ${13 * s}px sans-serif`;
    ctx.fillText('×'.repeat(t.maxHp - t.hp), t.x + 16 * s, t.y - 8 * s);
  }
}

function drawRock(ctx, r) {
  const s = r.size;
  const shades = ['#8f8f96', '#7d7d84', '#9c9ca3'];
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, r.x + 3, r.y + 8, 26 * s, 8 * s);
  ctx.fillStyle = shades[r.shade];
  ctx.beginPath();
  ctx.moveTo(r.x - 26 * s, r.y + 8 * s);
  ctx.lineTo(r.x - 16 * s, r.y - 18 * s);
  ctx.lineTo(r.x + 8 * s, r.y - 24 * s);
  ctx.lineTo(r.x + 26 * s, r.y + 2 * s);
  ctx.lineTo(r.x + 12 * s, r.y + 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(r.x - 14 * s, r.y - 16 * s);
  ctx.lineTo(r.x + 6 * s, r.y - 22 * s);
  ctx.lineTo(r.x + 2 * s, r.y - 8 * s);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.strokeStyle = '#4a4a52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x - 6, r.y - 14);
    ctx.lineTo(r.x + 4, r.y - 2);
    ctx.lineTo(r.x - 2, r.y + 8);
    ctx.stroke();
  }
}

function drawBush(ctx, b, time) {
  const s = b.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, b.x + 3, b.y + 6, 24 * s, 7 * s);
  ctx.fillStyle = '#3f7a2e';
  circle(ctx, b.x - 12 * s, b.y - 6 * s, 13 * s);
  circle(ctx, b.x + 12 * s, b.y - 6 * s, 13 * s);
  circle(ctx, b.x, b.y - 14 * s, 16 * s);
  ctx.fillStyle = '#2c5a20';
  circle(ctx, b.x - 6 * s, b.y - 2 * s, 10 * s);
  circle(ctx, b.x + 8 * s, b.y - 2 * s, 10 * s);
  if (b.berries > 0) {
    ctx.fillStyle = '#d43d5a';
    circle(ctx, b.x - 10 * s, b.y - 12 * s, 4);
    circle(ctx, b.x + 4 * s, b.y - 18 * s, 4);
    circle(ctx, b.x + 12 * s, b.y - 8 * s, 4);
  } else {
    ctx.fillStyle = '#cfe8c0';
    ctx.font = '11px sans-serif';
    ctx.fillText('regrowing…', b.x - 26, b.y - 24);
  }
}

function drawCampfire(ctx, f, time) {
  const flick = Math.sin(time * 9 + f.flame) * 3 + Math.sin(time * 23 + f.flame * 2) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, f.x, f.y + 8, 24, 7);
  ctx.fillStyle = '#7a7a82';
  circle(ctx, f.x - 14, f.y + 2, 7);
  circle(ctx, f.x + 14, f.y + 2, 7);
  circle(ctx, f.x, f.y + 6, 7);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(f.x - 16, f.y - 4, 32, 5);
  ctx.fillRect(f.x - 16, f.y + 2, 32, 5);
  // Flame: layered teardrops.
  const flame = (scale, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 34 * scale + flick * scale);
    ctx.quadraticCurveTo(f.x + 13 * scale, f.y - 8 * scale, f.x, f.y + 2);
    ctx.quadraticCurveTo(f.x - 13 * scale, f.y - 8 * scale, f.x, f.y - 34 * scale + flick * scale);
    ctx.fill();
  };
  flame(1, '#f07a1e');
  flame(0.66, '#f7b733');
  flame(0.36, '#ffe08a');
}

function drawTrap(ctx, t) {
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(t.x - 18, t.y - 4, 36, 8);
  ctx.fillStyle = t.broken ? '#8a8a8a' : '#d8d8de';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(t.x + i * 12 - 4, t.y - 2);
    ctx.lineTo(t.x + i * 12, t.y - (t.broken ? 5 : 16));
    ctx.lineTo(t.x + i * 12 + 4, t.y - 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawShelter(ctx, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, s.x, s.y + 26, 52, 10);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(s.x - 44, s.y - 22, 88, 48);
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.moveTo(s.x - 50, s.y - 20);
  ctx.lineTo(s.x, s.y - 58);
  ctx.lineTo(s.x + 50, s.y - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a6b2e';
  ctx.beginPath();
  ctx.moveTo(s.x - 50, s.y - 20);
  ctx.lineTo(s.x, s.y - 58);
  ctx.lineTo(s.x + 50, s.y - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a16';
  ctx.fillRect(s.x - 12, s.y - 2, 24, 28);
  ctx.fillStyle = '#f7d774';
  ctx.fillRect(s.x - 9, s.y + 2, 18, 20);
}

export function drawPlayer(ctx, player, time) {
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : Math.sin(time * 2) * 0.8;
  const x = player.x;
  const y = player.y + bob * 0.4;
  const flash = player.hurtFlash > 0;
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0, 12, 16, 5);
  // Legs.
  const legSwing = player.moving ? Math.sin(player.walkPhase) * 5 : 0;
  ctx.fillStyle = '#3a3f5a';
  ctx.fillRect(-8, 2 + legSwing * 0.3, 6, 12);
  ctx.fillRect(2, 2 - legSwing * 0.3, 6, 12);
  // Body: a weathered red shirt.
  ctx.fillStyle = flash ? '#ff6b5e' : '#b8433a';
  ctx.beginPath();
  ctx.ellipse(0, -8, 12, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head and hair.
  ctx.fillStyle = flash ? '#ffc9a8' : '#e8b88a';
  circle(ctx, 0, -26, 10);
  ctx.fillStyle = '#4a2f18';
  ctx.beginPath();
  ctx.arc(0, -28, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-10, -28, 20, 4);
  // Axe: rests on the shoulder, swings in an arc while attacking.
  const swingT = player.swing > 0 ? 1 - player.swing / 0.42 : 0;
  const axeAng = player.swing > 0
    ? player.swingAngle + (1 - swingT) * 1.9 - 0.95
    : -0.7 * player.face;
  ctx.save();
  ctx.translate(0, -10);
  ctx.rotate(axeAng);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(20, 0);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(20, -7);
  ctx.lineTo(30, 0);
  ctx.lineTo(20, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function drawWolf(ctx, wolf, time) {
  const bob = Math.sin(wolf.walkPhase) * 2;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0, 10, 22, 6);
  const grey = wolf.stun > 0 ? '#9a9aa2' : '#7d7d88';
  const dark = '#5d5d66';
  // Tail.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20 * wolf.face, -2);
  ctx.quadraticCurveTo(-30 * wolf.face, -8 + bob, -26 * wolf.face, 2);
  ctx.stroke();
  // Body.
  ctx.fillStyle = grey;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  const hx = 22 * wolf.face;
  circle(ctx, hx, -8, 10);
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(hx + 4 * wolf.face, -14);
  ctx.lineTo(hx + 9 * wolf.face, -24);
  ctx.lineTo(hx + 12 * wolf.face, -13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 6 * wolf.face, -14);
  ctx.lineTo(hx - 2 * wolf.face, -24);
  ctx.lineTo(hx + 2 * wolf.face, -13);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#8d8d98';
  ctx.beginPath();
  ctx.ellipse(hx + 9 * wolf.face, -5, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: amber, glowing at night.
  ctx.fillStyle = '#ffb52e';
  circle(ctx, hx + 3 * wolf.face, -10, 2.2);
  // Legs.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3.5;
  const legSwing = Math.sin(wolf.walkPhase) * 5;
  for (const lx of [-14, -5, 6, 15]) {
    ctx.beginPath();
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx + (lx % 2 === 0 ? legSwing : -legSwing) * 0.4, 13);
    ctx.stroke();
  }
  // Health bar when hurt.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-20, -34, 40, 5);
    ctx.fillStyle = '#e84a3a';
    ctx.fillRect(-19, -33, 38 * clamp(wolf.hp / wolf.maxHp, 0, 1), 3);
  }
  ctx.restore();
}

// Night darkens the world; stars, the moon and firelight are drawn over it.
export function drawNight(ctx, world, player, time, cam) {
  const { light, isNight, frac } = clockOf(time);
  const dark = 1 - light;
  if (dark <= 0.02) return;
  ctx.save();
  // Stars fade in as darkness deepens.
  if (isNight || frac > 0.68) {
    const starAlpha = clamp((dark - 0.4) * 1.6, 0, 1);
    ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5) % VIEW_W;
      const sy = (i * 89.3) % (VIEW_H * 0.55);
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = starAlpha * tw;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Moon, top right.
    const mx = VIEW_W - 120;
    const my = 84;
    ctx.fillStyle = `rgba(240,238,214,${0.25 + starAlpha * 0.65})`;
    circle(ctx, mx, my, 30);
    ctx.fillStyle = `rgba(210,208,188,${0.25 + starAlpha * 0.5})`;
    circle(ctx, mx - 9, my - 6, 6);
    circle(ctx, mx + 8, my + 8, 4);
  }
  // Darkness veil.
  ctx.fillStyle = `rgba(8,12,42,${dark * 0.72})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Firelight: holes of warm light cut back into the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, `rgba(255,176,66,${a})`);
    g.addColorStop(0.55, `rgba(255,120,30,${a * 0.45})`);
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    circle(ctx, x, y, r);
  };
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    glow(sx, sy, 210, 0.85);
  }
  // A faint ring of sight around the player.
  glow(player.x - cam.x, player.y - cam.y, 120, 0.35);
  ctx.restore();
  ctx.restore();
}
