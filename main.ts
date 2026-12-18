// ARUS — Duel Relik Nusantara: entrypoint for the make.fun card game bounty.
//
// Every round, the tide crowns a new element. Play three rounds ahead of
// the water — or the lanes take your hero under.
//
// A three-lane card battler from the Nusantara archipelago: 70 playable
// relics across Ombak, Api, Daun and Batu, three heroes with passives, and
// 20-card decks from a builder whose saved decks deal into real duels. A
// tide dial empowers one element each round (+2 to matching relics), three
// relics of one element anywhere on the board wake an Archipelago Surge
// (+3 to every lane holding that element), survivors decay 1 power a round,
// and six Indonesian keywords — Rantai, Gema, Korban, Surut, Badai, Layar —
// bend the lanes further. A Rival Intent chip telegraphs the AI captain's
// likely opening play before you commit.
//
// Ways to sail: a five-captain Campaign from Sunda Kelapa to the Banda Sea;
// Monsoon Season, a 7-day storm run where daily weather rewrites a duel
// rule for both sides, wins claim a passive relic 1-from-3, HP carries
// over, one loss ends the season, and Day 7 is Raja Badai, the Storm King;
// Voyage of Tides, a roguelike draft run across an 8-node sea map ending
// in a Boss Raid against the Leviathan, telegraphed intents and an enraged
// second phase included; a solver-backed Daily Puzzle graded against the
// true optimal line; a seeded Daily Tide; a Ladder of Ten Rivals from
// Bronze to Legend with a Hall of Fame; Quick Duel and pass-and-play
// versus. Around the duels: a relic album, a Relic Codex of eight island
// factions, 11 badges, statistics, a tutorial, synthesized sound with
// per-scene ambience, and accessibility options. Keyboard and mouse,
// fully offline static files.
//
// The four screenshots show, in order, the title poster — the Queen of
// the South Sea legendary at full size, Merapi and the Stone Naga fanned
// behind her, beside the live mode menu — the boss raid, the voyage map
// with its painted chart scenery, and the Monsoon Season relic pick under
// Day 4 weather.
//
// What this file does, in plain terms: it stages the finished game into the
// output directory the judges read, then seals a dossier describing exactly
// what was staged. The game itself is plain static files under game/ plus
// four screenshots under screenshots/. Nothing here reaches the network, and
// nothing here invents content: every byte that lands in the output tree is a
// byte that already existed in this repository.
//
// The staging contract, step by step:
//   1. Resolve the output directory: $MAKEFUN_OUTPUT_DIR when set (local
//      checks and previews), otherwise /output (the judge sandbox).
//   2. Copy game/ and screenshots/ across, preserving the folder shape.
//   3. Ask the vendored dossier writer to describe the staged tree under the
//      competition caps, and write its canonical bytes to dossier.json.
//   4. Refuse loudly, with a readable report, when the staged tree cannot
//      satisfy a cap. A silent truncation would hand the judges a different
//      game than the one in this repo, so refusal beats repair here.
//
// The caps below mirror the competition requirements for
// best-card-game-20261218-0000. They are spelled out rather than imported so
// that a reader can audit the limits without opening the vendor file.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is wherever this file sits; resolving from the module
// URL keeps the script honest no matter which directory node was launched in.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Competition caps, copied from the published requirements. The dossier
// writer enforces each of these and names the one that trips.
const CAPS = {
  // Source text the dossier may carry. Our game source is budgeted against
  // this number: comments stay, minification never happens, and new modules
  // earn their bytes or they do not ship.
  text_max_bytes: 163_840,
  // Four screenshots, cover first by filename, each a real render and each
  // small enough to travel inside the dossier.
  screenshots: { max: 4, max_bytes: 262_144 },
  // The whole game tree: file count, total weight, and the longest path.
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
} as const;

// Folders that make up the deliverable. game/ is the playable static site;
// screenshots/ holds the four judge-facing renders. Everything else in the
// repo (this file, the README, the vendor copy) is evidence, not cargo.
const CARGO = ['game', 'screenshots'] as const;

function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return resolve(fromEnv);
  return '/output';
}

// A tiny inventory used only for the refusal report and the final log line:
// how many files, how many bytes, per cargo folder. It walks the staged copy,
// not the repo, so the numbers describe what the judges would receive.
function inventory(root: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  walk(root);
  return { files, bytes };
}

// When the dossier writer refuses, turn its terse error into a report a human
// can act on: which cap, what we staged, and where to trim. The process still
// exits non-zero; the report is guidance, not a pardon.
function refusalReport(error: unknown, staged: string): string {
  const reason = error instanceof Error ? error.message : String(error);
  const lines: string[] = [];
  lines.push('ARUS dossier refused — the staged game breaks a competition cap.');
  lines.push(`Reason: ${reason}`);
  for (const folder of CARGO) {
    const dir = join(staged, folder);
    if (!existsSync(dir)) {
      lines.push(`  ${folder}/  MISSING from the staged output`);
      continue;
    }
    const inv = inventory(dir);
    lines.push(`  ${folder}/  ${inv.files} files, ${inv.bytes} bytes`);
  }
  lines.push('Caps in force:');
  lines.push(`  source text        <= ${CAPS.text_max_bytes} bytes`);
  lines.push(`  screenshots        <= ${CAPS.screenshots.max} files, each <= ${CAPS.screenshots.max_bytes} bytes`);
  lines.push(`  game files         <= ${CAPS.game_max_files}`);
  lines.push(`  game total         <= ${CAPS.game_max_bytes} bytes`);
  lines.push(`  longest game path  <= ${CAPS.game_path_max_bytes} bytes`);
  lines.push('Trim the named folder in the repository, then run this entrypoint again.');
  return lines.join('\n');
}

function stage(outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  for (const folder of CARGO) {
    const from = join(repoRoot, folder);
    if (!existsSync(from)) {
      throw new Error(`cargo folder ${folder}/ is missing beside main.ts; nothing honest to stage`);
    }
    // cpSync with force makes re-runs idempotent: a second local check simply
    // refreshes the staged tree instead of failing on yesterday's copy.
    cpSync(from, join(outDir, folder), { recursive: true, force: true });
  }
}

function main(): void {
  const outDir = outputDirectory();
  stage(outDir);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, { ...CAPS, screenshots: { ...CAPS.screenshots } });
  } catch (error) {
    console.error(refusalReport(error, outDir));
    process.exitCode = 1;
    return;
  }

  // Canonical bytes, written exactly as the writer produced them. Re-encoding
  // or pretty-printing here would break the byte match the gate checks.
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const game = inventory(join(outDir, 'game'));
  const shots = inventory(join(outDir, 'screenshots'));
  console.log(
    `ARUS dossier written: ${dossier.byteLength} bytes ` +
      `(game ${game.files} files/${game.bytes} bytes, ` +
      `${shots.files} screenshots/${shots.bytes} bytes sealed)`,
  );
}

main();
