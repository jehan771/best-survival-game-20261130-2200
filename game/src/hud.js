// hud.js — the HUD, drawn on the same canvas as the world so every
// screenshot shows it: health and hunger bars, the day/night dial, the
// inventory, craft buttons, messages, and the title/end screens.
import { clamp } from './random.js';
import { clockOf, phaseName, WIN_DAY } from './world.js';
import { RECIPES } from './player.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10,14,20,0.62)';
  ctx.beginPath();
  ctx.roundRect(x - 30, y - 4, w + 30, h + 8, 8);
  ctx.fill();
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(icon, x - 26, y + h - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 5);
  ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x + 6, y + h - 4);
}

export function drawHud(ctx, game) {
  const { player, time, messages } = game;
  const clock = clockOf(time);

  // Top-left: health + hunger.
  bar(ctx, 52, 18, 220, 16, player.hp / player.maxHp,
    player.hp > 30 ? '#e84a3a' : '#ff2e1e', `${Math.ceil(player.hp)} HP`, '♥');
  bar(ctx, 52, 46, 220, 16, player.hunger / player.maxHunger,
    '#f2a541', `${Math.ceil(player.hunger)} food`, '🍖');

  // Top-center: day + phase + the sun/moon dial.
  ctx.fillStyle = 'rgba(10,14,20,0.62)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 130, 12, 260, 56, 10);
  ctx.fill();
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${Math.min(clock.day, WIN_DAY)} of ${WIN_DAY} — ${phaseName(clock)}`, VIEW_W / 2, 34);
  // Dial: an arc with a sun by day and a moon by night.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 66, 26, Math.PI, 0);
  ctx.stroke();
  const dialA = Math.PI + clock.frac * Math.PI;
  const dx = VIEW_W / 2 + Math.cos(dialA) * 26;
  const dy = 66 - Math.sin(dialA) * 26;
  ctx.fillStyle = clock.isNight ? '#e8e4c8' : '#ffd94a';
  ctx.beginPath();
  ctx.arc(dx, dy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';

  // Top-right: inventory.
  ctx.fillStyle = 'rgba(10,14,20,0.62)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 268, 12, 256, 56, 10);
  ctx.fill();
  const items = [
    ['🪵', player.wood, 'wood'],
    ['🪨', player.stone, 'stone'],
    ['🫐', player.berries, 'berries'],
  ];
  ctx.font = '17px sans-serif';
  items.forEach(([icon, n], i) => {
    const x = VIEW_W - 252 + i * 84;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${icon} ${n}`, x, 48);
  });
  ctx.font = '11px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD move · Click chop · R eat', VIEW_W - 252, 62);

  // Bottom: craft buttons (also clickable with the mouse).
  const buttons = craftButtons(game);
  for (const b of buttons) {
    const afford = b.afford;
    ctx.fillStyle = afford ? 'rgba(20,60,36,0.82)' : 'rgba(40,40,46,0.72)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = afford ? '#7fc76a' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.letter}  ${b.label}`, b.x + b.w / 2, b.y + 20);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = afford ? '#cfe8b8' : 'rgba(255,255,255,0.6)';
    ctx.fillText(b.cost, b.x + b.w / 2, b.y + 38);
    ctx.textAlign = 'left';
  }

  // Objective line, bottom-left above the buttons.
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(game.objective, 18, VIEW_H - 64);

  // Toasts.
  let ty = 96;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const m of messages) {
    ctx.fillStyle = `rgba(10,14,20,${0.7 * m.alpha})`;
    const w = ctx.measureText(m.text).width + 24;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, ty - 18, w, 26, 7);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${m.alpha})`;
    ctx.fillText(m.text, VIEW_W / 2, ty);
    ty += 32;
  }
  ctx.textAlign = 'left';

  // Context prompt: rest at the shelter, or the nearest build hint.
  if (game.prompt) {
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,20,0.7)';
    const w = ctx.measureText(game.prompt).width + 24;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, VIEW_H - 118, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(game.prompt, VIEW_W / 2, VIEW_H - 99);
    ctx.textAlign = 'left';
  }
}

// The craft buttons' screen rectangles; main.js uses the same list for clicks.
export function craftButtons(game) {
  const keys = ['campfire', 'trap', 'shelter'];
  const w = 190;
  const h = 48;
  const gap = 12;
  const total = keys.length * w + (keys.length - 1) * gap;
  const x0 = VIEW_W - total - 16;
  const y = VIEW_H - h - 14;
  return keys.map((key, i) => {
    const recipe = RECIPES[key];
    const cost = `${recipe.wood}🪵${recipe.stone ? ` + ${recipe.stone}🪨` : ''}`;
    return {
      key, letter: recipe.key, label: recipe.label, cost, x: x0 + i * (w + gap), y, w, h,
      afford: game.player.wood >= recipe.wood && game.player.stone >= recipe.stone,
    };
  });
}

function screenPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8,12,24,0.48)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(16,22,36,0.92)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 330, 130, 660, 420, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(title, VIEW_W / 2, 200);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  let y = 248;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 30;
  }
  ctx.textAlign = 'left';
}

export function drawTitle(ctx) {
  screenPanel(ctx, 'EMBERFALL ISLE', [
    'You wash up on a strange isle with an axe and an empty stomach.',
    'Gather by day. Build before dusk. Survive the wolves of the night.',
    'Hold out until the dawn of Day 4.',
    '',
    'WASD / arrows — move      Click — swing your axe',
    'E — campfire (5 wood + 3 stone)    F — spike trap (4 wood)',
    'B — shelter (12 wood + 6 stone)    R — eat a berry    M — mute',
    '',
    'Click anywhere to begin.',
  ], '#f7b733');
}

export function drawEnd(ctx, won, stats) {
  if (won) {
    screenPanel(ctx, 'DAWN OF DAY 4', [
      'The wolves are gone. The sun climbs over Emberfall Isle —',
      'and you are still standing on it.',
      '',
      `You gathered ${stats.wood} wood, ${stats.stone} stone and ${stats.berries} berries,`,
      `built ${stats.built} structures and drove off ${stats.wolves} wolves.`,
      '',
      'Click to play again.',
    ], '#7fc76a');
  } else {
    screenPanel(ctx, 'THE ISLE KEEPS YOU', [
      'Night fell, and the isle did not let go.',
      '',
      `You reached Day ${stats.day} — ${stats.wolves} wolves driven off,`,
      `${stats.built} structures built before the end.`,
      '',
      'Click to try again.',
    ], '#e84a3a');
  }
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '16px sans-serif';
  ctx.fillText('Press P to continue', VIEW_W / 2, VIEW_H / 2 + 26);
  ctx.textAlign = 'left';
}
