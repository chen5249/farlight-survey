// Farlight Survey — the entrypoint (Node 22, standard library only). It hands
// the game in: copies game/ and screenshots/ from beside this file to /output
// and writes /output/dossier.json with the vendored make.fun library.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps for a game entry: the dossier text cap shapes the bytes,
// the rest refuse an entry the scorer would refuse.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(checkEntry(out).join('\n'));
  process.exitCode = 1;
}

/**
 * A short self-check of the entry in `out`: every refusal the gate would make
 * of game/ and screenshots/, one line each. Only directory listings and the
 * first bytes of each screenshot are read.
 */
function checkEntry(outDir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  let entries = 0;
  let gameBytes = 0;
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > 1000) problems.push(`game/${path}: path over 1000 bytes`);
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, path);
      else if (entry.isFile()) gameBytes += lstatSync(full).size;
      else problems.push(`game/${path}: not a plain file or directory`);
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    problems.push('game/ is missing or cannot be read');
  }
  if (entries > 993) problems.push(`game/ has ${fmt(entries)} files and directories (max 993)`);
  if (gameBytes > 50331648) problems.push(`game/ files come to ${fmt(gameBytes)} bytes (max 48 MiB)`);
  try {
    const index = lstatSync(join(gameDir, 'index.html'));
    if (!index.isFile()) problems.push('game/index.html is not a regular file');
    else if (index.size > 1048576) problems.push(`game/index.html is ${fmt(index.size)} bytes (max 1 MiB)`);
  } catch {
    problems.push('game/index.html is missing');
  }
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      const full = join(shotsDir, name);
      const size = lstatSync(full).size;
      if (size > 262144) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max 256 KiB)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad name (letters, digits, . _ -, not starting with . or -)`);
      }
    }
  } catch {
    problems.push('screenshots/ is missing or cannot be read');
  }
  return problems.length === 0 ? ['(self-check found nothing else wrong)'] : problems;
}
