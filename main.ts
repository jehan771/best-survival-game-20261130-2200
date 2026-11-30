// Emberfall Isle — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier from the kit's
// vendor/makefun-game.ts.
//
// Node 22 standard library only: no install, no build step, no network.
//
// The grader runs this twice from a read-only repository at /bot, with a
// writable /output, as user 65534, from working directory /. /output is a
// mount point, so this program NEVER removes, renames, recreates or chmods
// the output directory itself: it only clears the entries inside it, then
// creates the directory with mkdirSync(..., { recursive: true }).

import { buildDossier } from './vendor/makefun-game.ts';
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the game is handed in: MAKEFUN_OUTPUT_DIR outside the grader, /output in it. */
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

/** The repository root, from this file's own location (the grader runs from /). */
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

/** The dossier caps from the bounty's gate. */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/**
 * Empty a directory without touching the directory itself: create it if it
 * is missing, then remove each entry inside it, one by one. The directory
 * (a mount point in the grader) is never removed, renamed or recreated.
 */
function clearContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

/** Copy a directory tree of plain files, in name order, creating directories as needed. */
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  const entries = readdirSync(from, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const src = join(from, entry.name);
    const dest = join(to, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dest);
    } else if (entry.isFile()) {
      copyFileSync(src, dest);
    } else {
      throw new Error(`copyTree: ${src}: not a plain file or directory`);
    }
  }
}

/** The grader's own caps on /output: 1,000 entries and 64 MiB in all. */
const OUTPUT_MAX_ENTRIES = 1000;
const OUTPUT_MAX_BYTES = 64 * 1024 * 1024;

/**
 * Count the entries (files and directories alike, the output directory
 * itself not counted) and bytes under a directory, and refuse when the
 * grader's caps are past: fail here, loudly, instead of handing in output
 * the grader would reject.
 */
function checkOutputCaps(dir: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const walk = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      entries++;
      const path = join(at, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.isFile()) {
        bytes += statSync(path).size;
      } else {
        throw new Error(`checkOutputCaps: ${path}: not a plain file or directory`);
      }
    }
  };
  walk(dir);
  if (entries > OUTPUT_MAX_ENTRIES) {
    throw new Error(`output holds ${entries} entries, over the ${OUTPUT_MAX_ENTRIES} allowed`);
  }
  if (bytes > OUTPUT_MAX_BYTES) {
    throw new Error(`output holds ${bytes} bytes, over the ${OUTPUT_MAX_BYTES} allowed`);
  }
  return { entries, bytes };
}

function main(): void {
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!statSync(gameSrc, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`game/: no such directory under ${REPO_ROOT}`);
  }
  if (!statSync(shotsSrc, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`screenshots/: no such directory under ${REPO_ROOT}`);
  }

  clearContents(OUTPUT_DIR);
  copyTree(gameSrc, join(OUTPUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  const { entries, bytes } = checkOutputCaps(OUTPUT_DIR);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes); output: ${entries} entries, ${bytes} bytes`);
}

main();
