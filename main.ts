// main.ts — Emberfall Isle's hand-in program.
//
// It copies the playable game (game/) and the screenshots (screenshots/)
// from this repository into the output directory and writes
// /output/dossier.json with buildDossier from the kit's vendor library,
// exactly the shape the gate rebuilds and compares byte for byte.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for
// /output:  MAKEFUN_OUTPUT_DIR=out node main.ts
// It is deterministic: two runs over the same repository write the same
// bytes, so the grader's two runs agree.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(REPO_ROOT, name);
  const to = join(OUTPUT_DIR, name);
  if (!existsSync(from)) throw new Error(`main.ts: missing ${name}/ in the repository`);
  cpSync(from, to, { recursive: true });
}

function main(): void {
  // Start from a clean output directory so a stale file can never leak
  // into the hand-in and break the two runs' byte equality.
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  console.log(`wrote ${OUTPUT_DIR}/dossier.json (${dossier.length} bytes)`);
}

main();
