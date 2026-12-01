// Ashlight: Emberfall hand-in entry. This program copies the static game and its
// browser-captured scenes into the grader's output, then builds the deterministic
// dossier with make.fun's unchanged kit library.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
const outputScreenshots = join(output, 'screenshots');
mkdirSync(outputScreenshots, { recursive: true });
const sourceScreenshots = join(root, 'screenshots');
if (existsSync(sourceScreenshots)) {
  for (const name of readdirSync(sourceScreenshots)) {
    if (!name.endsWith('.png.b64')) continue;
    const encoded = readFileSync(join(sourceScreenshots, name), 'utf8');
    const decoded = Buffer.from(encoded, 'base64');
    if (decoded.toString('base64') !== encoded) throw new Error(`Non-canonical base64 screenshot: ${name}`);
    writeFileSync(join(outputScreenshots, name.slice(0, -4)), decoded);
  }
}

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Ashlight dossier refused: ${error.message}`);
    process.exitCode = 1;
  } else throw error;
}
