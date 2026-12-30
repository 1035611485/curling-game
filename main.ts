// Entry point: copy the playable game and its screenshots into the output directory
// and build the dossier make.fun scores from. Run: `node main.ts`, or set
// MAKEFUN_OUTPUT_DIR to choose where the bundle lands.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? join(here, 'out'));
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots_max: 4,
  screenshot_max_bytes: 262144,
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from, to) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

copyTree(join(here, 'game'), join(out, 'game'));
copyTree(join(here, 'screenshots'), join(out, 'screenshots'));

let dossier;
try {
  dossier = buildDossier(out, dossierCaps);
} catch (error) {
  console.error(`dossier refused: ${error.message}`);
  process.exit(1);
}
writeFileSync(join(out, 'dossier.json'), `${JSON.stringify(dossier, null, 2)}\n`);
console.log(`dossier written to ${join(out, 'dossier.json')}`);
