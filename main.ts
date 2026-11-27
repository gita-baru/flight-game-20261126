// Ring Runner: Coastal Flight — entry program for the make.fun flight game
// bounty (Node 22, standard library only, no install step).
//
// The grader runs this file twice in a sandbox with no network. Each run
// copies this repository's game/ folder (the playable static game) and its
// screenshots/ folder into the output directory, then writes dossier.json
// with the vendored make.fun library. The dossier is what the judge reads:
// the screenshots plus an outline of the game source. Both runs must write
// identical bytes, so this program uses no clock, no randomness and no
// network — only file copies and the deterministic dossier build.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyFolderIfPresent(name) {
  const source = join(repoDir, name);
  if (!existsSync(source)) return;
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyFolderIfPresent('game');
copyFolderIfPresent('screenshots');

// The gate's caps, passed through so this program refuses exactly what the
// scorer would refuse: dossier text 160 KiB, at most 4 screenshots of
// 256 KiB each, game/ at most 993 entries and 48 MiB, paths up to 1000
// bytes. Only text_max_bytes shapes the dossier bytes.
const dossierBytes = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
