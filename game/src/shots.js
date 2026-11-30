// shots.js — deterministic staged scenes for the screenshots. Each shot
// is a real render of the game's own code: the same world, player, wolves
// and structures the game itself draws, arranged by a query parameter
// (?shot=1..4) so the maker can capture the game at its best.
import { mulberry32 } from './random.js';
import { makeWolf } from './enemies.js';

// Applies one staged scene to a fresh game state. Returns the shot's name.
export function applyShot(game, n) {
  const rand = mulberry32(7);
  const { world, player } = game;
  if (n === 1) {
    // Cover: night, wolves closing in on a lit campfire.
    game.time = 120 * 1 + 96; // night of day 2
    player.x = world.cx - 40;
    player.y = world.cy + 60;
    player.wood = 6; player.stone = 4; player.berries = 3;
    player.hp = 82; player.hunger = 64;
    world.campfires.push({ x: player.x + 10, y: player.y - 46, lit: true, flame: 1.2 });
    world.traps.push({ x: player.x - 90, y: player.y + 70, armed: true, broken: false });
    world.shelters.push({ x: player.x + 150, y: player.y + 90, w: 86, h: 64 });
    game.wolves = [
      makeWolf(player.x - 190, player.y - 90, 2),
      makeWolf(player.x + 200, player.y - 40, 2),
      makeWolf(player.x + 120, player.y + 170, 2),
    ];
    game.wolves[0].face = 1;
    game.wolves[1].face = -1;
    game.nightSpawned = true;
    game.state = 'playing';
    game.message('Night falls — the wolves are hunting.');
    return '1-night.png';
  }
  if (n === 2) {
    // Midday of day 2: gathering, a campfire lit, a trap set.
    game.time = 120 * 1 + 38;
    const tree = world.trees.find((t) => t.hp > 0);
    player.x = tree.x - 52;
    player.y = tree.y + 26;
    player.wood = 11; player.stone = 7; player.berries = 5;
    player.hp = 100; player.hunger = 88;
    player.swing = 0.3;
    player.swingAngle = Math.atan2(tree.y - player.y, tree.x - player.x);
    world.campfires.push({ x: player.x + 170, y: player.y + 110, lit: true, flame: 2.4 });
    world.traps.push({ x: player.x + 120, y: player.y - 60, armed: true, broken: false });
    tree.hp = 2; // already chopped once: the notch shows
    game.state = 'playing';
    game.message('Chop pines for wood — build before dusk.');
    return '2-day.png';
  }
  if (n === 3) {
    // Morning of day 1: the island at first light, title over it.
    game.time = 6;
    player.x = world.cx - 560;
    player.y = world.cy + 420;
    game.state = 'title';
    return '3-start.png';
  }
  // Dawn of day 4: survived.
  game.time = 120 * 3 + 118;
  player.x = world.cx - 30;
  player.y = world.cy + 40;
  player.wood = 4; player.stone = 2; player.berries = 1;
  player.hp = 64; player.hunger = 41;
  world.campfires.push({ x: player.x + 60, y: player.y - 60, lit: true, flame: 0.6 });
  world.shelters.push({ x: player.x - 140, y: player.y + 80, w: 86, h: 64 });
  game.stats = { wood: 34, stone: 21, berries: 12, built: 4, wolves: 5, day: 4 };
  game.state = 'won';
  return '4-dawn.png';
}
