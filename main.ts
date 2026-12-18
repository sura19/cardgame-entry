// Monsoon Kites hand-in program: copies game/ and screenshots/ from this
// repository to the output directory and writes dossier.json there with the
// kit library, so the sealed scorer can rebuild the same dossier byte for byte.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyEntryTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ beside main.ts; the entry is incomplete`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

function handInMonsoonKites(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const shots = readdirSync(join(outputDir, 'screenshots')).sort();
  console.log(`Monsoon Kites handed in: game/, ${shots.length} screenshots (${shots.join(', ')})`
    + ` and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

try {
  handInMonsoonKites();
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier refused: ${error.message}`);
  } else {
    console.error(`hand-in failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  process.exit(1);
}
