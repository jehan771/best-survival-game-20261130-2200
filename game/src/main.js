// main.js — Emberfall Isle: the game loop, state machine, camera,
// particles, and the rules that tie gathering, crafting and the night
// together. Survive until the dawn of Day 4.
import { mulberry32, clamp, dist } from './random.js';
import { makeWorld, clockOf, DAY_LENGTH, WIN_DAY } from './world.js';
import { makePlayer, movePlayer, startSwing, resolveSwing, craft, eatBerry, shelterNear, AXE_COOLDOWN } from './player.js';
import { spawnWolves, updateWolf } from './enemies.js';
import { drawIsland, drawPlayer, drawWolf, drawNight, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawTitle, drawEnd, drawPaused, craftButtons } from './hud.js';
import { makeInput, bindInput } from './input.js';
import { applyShot } from './shots.js';
import { SoundBank } from './audio.js';

const SEED = 7;
const AXE_COOLDOWN_MID = AXE_COOLDOWN / 2; // the swing lands halfway through
const HUNGER_DRAIN = 0.32; // per second
const STARVE_DAMAGE = 2; // per second at zero hunger
const REST_HEAL = 60;
const REST_HUNGER_COST = 15;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sounds = new SoundBank();
    this.input = makeInput();
    this.reset();
    bindInput(this.input, canvas, (x, y) => this.onClick(x, y));
  }

  reset() {
    this.world = makeWorld(SEED);
    this.player = makePlayer(this.world.cx - 560, this.world.cy + 420);
    this.wolves = [];
    this.time = 0;
    this.state = 'title'; // title | playing | paused | won | lost
    this.messages = [];
    this.particles = [];
    this.floaters = [];
    this.nightSpawned = false;
    this.resting = 0; // >0 while the rest fade runs
    this.shake = 0;
    this.stats = { wood: 0, stone: 0, berries: 0, built: 0, wolves: 0, day: 1 };
    this.objective = 'Survive until the dawn of Day 4 — gather wood, stone and berries.';
    this.prompt = '';
    this.camera = { x: 0, y: 0 };
  }

  message(text) {
    this.messages.push({ text, alpha: 1, life: 3.2 });
    if (this.messages.length > 3) this.messages.shift();
  }

  floater(text, x, y, color) {
    this.floaters.push({ text, x, y, life: 1.1, color: color || '#fff' });
  }

  burst(x, y, color, n) {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.6 + Math.random() * 0.4, color });
    }
  }

  // Snap the camera onto the player at once (used by staged screenshots,
  // where the game loop never runs to ease it there).
  snapCamera() {
    const p = this.player;
    this.camera.x = clamp(p.x - VIEW_W / 2, 0, 2400 - VIEW_W);
    this.camera.y = clamp(p.y - VIEW_H / 2, 0, 1600 - VIEW_H);
  }

  // --- events from the player / wolves ------------------------------------
  onEvent(ev) {
    const s = this.sounds;
    if (ev.type === 'chop') {
      s.chop();
      this.burst(ev.x, ev.y - 20, ev.kind === 'tree' ? '#7a9a4a' : '#9a9aa2', 8);
      this.shake = 3;
      if (ev.felled) { this.stats.wood += 3; this.message('Pine felled — +3 wood.'); }
      if (ev.broken) { this.stats.stone += 3; this.message('Boulder broken — +3 stone.'); }
    } else if (ev.type === 'pick') {
      s.pickup();
      this.stats.berries += 2;
      this.burst(ev.x, ev.y - 10, '#d43d5a', 8);
    } else if (ev.type === 'gain') {
      this.floater(ev.text, ev.x, ev.y, '#ffe08a');
    } else if (ev.type === 'whiff') {
      s.noise(0.05, 0.08, 1800, 'bandpass');
    } else if (ev.type === 'hitWolf') {
      s.chop();
      this.burst(ev.x, ev.y - 8, '#c8c8d0', 10);
      this.shake = 4;
      ev.wolf.stun = 0.25;
    } else if (ev.type === 'wolfDown') {
      s.wolfDie();
      this.stats.wolves += 1;
      this.floater('Wolf driven off!', ev.x, ev.y - 30, '#ffb52e');
      this.burst(ev.x, ev.y, '#7d7d88', 16);
    } else if (ev.type === 'bite') {
      s.wolfBite();
      this.hurtPlayer(ev.damage);
    } else if (ev.type === 'growl') {
      s.growl();
    } else if (ev.type === 'trapHit') {
      s.trapSnap();
      this.burst(ev.x, ev.y, '#d8d8de', 12);
      this.floater('Trap sprung!', ev.x, ev.y - 28, '#ff8a5e');
      if (ev.wolf.hp <= 0) this.stats.wolves += 1;
    } else if (ev.type === 'fire') {
      s.fireIgnite();
      this.stats.built += 1;
    } else if (ev.type === 'trap') {
      s.craft();
      this.stats.built += 1;
    } else if (ev.type === 'shelter') {
      s.craft();
      this.stats.built += 1;
    }
  }

  hurtPlayer(damage) {
    const p = this.player;
    if (p.dead || this.state !== 'playing') return;
    p.hp -= damage;
    p.hurtFlash = 0.35;
    this.shake = 6;
    this.sounds.hurt();
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      this.state = 'lost';
      this.stats.day = clockOf(this.time).day;
      this.sounds.loseDirge();
    }
  }

  // --- input ---------------------------------------------------------------
  onClick(sx, sy) {
    this.sounds.ensure();
    if (this.state === 'title') {
      this.state = 'playing';
      this.message('Day 1 — gather before dusk. The wolves come at night.');
      return;
    }
    if (this.state === 'won' || this.state === 'lost') {
      this.reset();
      this.state = 'playing';
      this.message('Day 1 — gather before dusk. The wolves come at night.');
      return;
    }
    if (this.state === 'paused') {
      this.state = 'playing';
      return;
    }
    // Craft buttons first.
    for (const b of craftButtons(this)) {
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
        const msg = craft(this.player, this.world, b.key, (e) => this.onEvent(e));
        this.message(msg);
        return;
      }
    }
    // Otherwise swing the axe toward the click, in world coordinates.
    const wx = sx + this.camera.x;
    const wy = sy + this.camera.y;
    if (startSwing(this.player, wx, wy)) {
      // The swing resolves at its impact moment, mid-animation.
      this.pendingSwing = true;
    }
  }

  handleKeys() {
    const pressed = this.input.pressed;
    if (pressed.has('KeyM')) {
      const muted = this.sounds.toggleMute();
      this.message(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (this.state === 'playing') {
      if (pressed.has('KeyP') || pressed.has('Escape')) {
        this.state = 'paused';
      } else if (pressed.has('KeyR')) {
        const msg = eatBerry(this.player);
        this.message(msg);
        if (msg.startsWith('Ate')) this.sounds.eat();
        else this.sounds.denied();
      } else if (pressed.has('KeyE') || pressed.has('KeyF') || pressed.has('KeyB')) {
        // E near a shelter at night means rest, not build.
        const shelter = shelterNear(this.player, this.world);
        const clock = clockOf(this.time);
        if (pressed.has('KeyE') && shelter && clock.isNight) {
          this.restUntilDawn();
        } else {
          const key = pressed.has('KeyE') ? 'campfire' : pressed.has('KeyF') ? 'trap' : 'shelter';
          const msg = craft(this.player, this.world, key, (e) => this.onEvent(e));
          this.message(msg);
        }
      }
    } else if (this.state === 'paused' && (pressed.has('KeyP') || pressed.has('Escape'))) {
      this.state = 'playing';
    }
    pressed.clear();
  }

  restUntilDawn() {
    const p = this.player;
    p.hp = clamp(p.hp + REST_HEAL, 0, p.maxHp);
    p.hunger = clamp(p.hunger - REST_HUNGER_COST, 0, p.maxHunger);
    this.resting = 1.4;
    this.sounds.dawnChime();
    // Jump the clock to the next dawn; the wolves are gone by then.
    const dayStart = Math.floor(this.time / DAY_LENGTH) * DAY_LENGTH;
    this.time = dayStart + DAY_LENGTH * 0.94;
    this.wolves = [];
    this.nightSpawned = false;
    this.message('You rest in the shelter — dawn breaks over the isle.');
  }

  // --- update --------------------------------------------------------------
  update(dt) {
    this.handleKeys();
    if (this.state !== 'playing') {
      if (this.resting > 0) this.resting -= dt;
      return;
    }
    const p = this.player;
    const clock = clockOf(this.time);

    // Hunger, starvation, and slow recovery on a full stomach.
    p.hunger = clamp(p.hunger - HUNGER_DRAIN * dt, 0, p.maxHunger);
    if (p.hunger <= 0) {
      p.hp -= STARVE_DAMAGE * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        p.dead = true;
        this.state = 'lost';
        this.stats.day = clock.day;
        this.sounds.loseDirge();
        return;
      }
    } else if (p.hunger > 50 && p.hp < p.maxHp) {
      p.hp = clamp(p.hp + 0.8 * dt, 0, p.maxHp);
    }
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (p.swing > 0) {
      p.swing -= dt;
      if (this.pendingSwing && p.swing <= AXE_COOLDOWN_MID) {
        this.pendingSwing = false;
        resolveSwing(p, this.world, this.wolves, (e) => this.onEvent(e));
      }
    }

    movePlayer(p, this.input, dt, this.world);

    // Night falls: the pack arrives.
    if (clock.isNight && !this.nightSpawned) {
      this.nightSpawned = true;
      const rand = mulberry32(SEED + clock.day * 101);
      this.wolves = spawnWolves(this.world, p, clock.day, rand);
      this.message(`Night ${clock.day} — ${this.wolves.length} wolves hunt. Stay in the firelight!`);
      this.sounds.growl();
    }
    // Dawn: the pack leaves.
    if (!clock.isNight && this.nightSpawned && clock.frac >= 0.94) {
      this.nightSpawned = false;
      if (this.wolves.length) {
        this.message('Dawn — the wolves slink away.');
        this.sounds.dawnChime();
      }
      this.wolves = [];
    }

    for (const w of this.wolves) updateWolf(w, dt, p, this.world, (e) => this.onEvent(e));
    this.wolves = this.wolves.filter((w) => w.hp > 0);

    // Berry bushes regrow.
    for (const b of this.world.bushes) {
      if (b.berries === 0 && b.regrowIn > 0) {
        b.regrowIn -= dt;
        if (b.regrowIn <= 0) b.berries = 2;
      }
    }

    // Victory: the dawn of day 4.
    if (clock.day >= WIN_DAY && clock.isDawn) {
      this.state = 'won';
      this.stats.day = WIN_DAY;
      this.sounds.winFanfare();
    }

    // Objective and shelter prompt.
    this.objective = clock.isNight
      ? 'Night — stay in the firelight, or lure wolves onto your traps.'
      : `Day ${clock.day} — gather and build before dusk. Dawn of Day ${WIN_DAY} is the goal.`;
    const shelter = shelterNear(p, this.world);
    this.prompt = shelter && clock.isNight ? 'Press E — rest in the shelter until dawn' : '';

    // Camera follows the player.
    const tx = clamp(p.x - VIEW_W / 2, 0, 2400 - VIEW_W);
    const ty = clamp(p.y - VIEW_H / 2, 0, 1600 - VIEW_H);
    this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 6);

    // Messages, floaters, particles.
    for (const m of this.messages) {
      m.life -= dt;
      m.alpha = clamp(m.life / 1.2, 0, 1);
    }
    this.messages = this.messages.filter((m) => m.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 26 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);

    this.time += dt;
  }

  // --- render ---------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    const light = drawIsland(ctx, this.world, this.time, this.camera);
    // Wolves and the player, sorted by y.
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    const actors = [];
    for (const w of this.wolves) actors.push({ y: w.y, fn: () => drawWolf(ctx, w, this.time) });
    actors.push({ y: this.player.y, fn: () => drawPlayer(ctx, this.player, this.time) });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.fn();
    // Particles and floaters.
    for (const pt of this.particles) {
      ctx.globalAlpha = clamp(pt.life / 0.6, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.restore();
    drawNight(ctx, this.world, this.player, this.time, this.camera);
    ctx.restore();

    if (this.state === 'playing' || this.state === 'paused') {
      drawHud(ctx, this);
      if (this.state === 'paused') drawPaused(ctx);
    } else if (this.state === 'title') {
      drawHud(ctx, this);
      drawTitle(ctx);
    } else if (this.state === 'won' || this.state === 'lost') {
      drawHud(ctx, this);
      drawEnd(ctx, this.state === 'won', this.stats);
    }
    if (this.resting > 0) {
      ctx.fillStyle = `rgba(8,10,20,${clamp(this.resting, 0, 0.85)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('You rest… dawn breaks.', VIEW_W / 2, VIEW_H / 2);
      ctx.textAlign = 'left';
    }
  }

  frame(dt) {
    this.update(dt);
    this.render();
  }
}


function boot() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const game = new Game(canvas);
  // Staged screenshot scenes (?shot=1..4) render the same game, arranged.
  const params = new URLSearchParams(window.location.search);
  const shot = Number(params.get('shot') || 0);
  if (shot >= 1 && shot <= 4) {
    applyShot(game, shot);
    game.snapCamera();
    // A clean capture: the page hint sits below the canvas, so hide it and
    // size the canvas to exactly the viewport for staged shots.
    const hint = document.querySelector('.hint');
    if (hint) hint.style.display = 'none';
    canvas.style.width = '1280px';
    canvas.style.height = '720px';
    game.render();
    // Keep rendering so the night flicker settles before the capture.
    let frames = 0;
    const step = () => {
      if (frames++ < 3) {
        game.render();
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  } else {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      game.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  // Test hook: the play-test reads the live state through it.
  window.EMBERFALL = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
