/* Hublot_Cheung */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lintPackDir } from './pack-utils.ts';
import { CatalogSchema } from '../src/packs/manifest.ts';
import { WATERMARK } from './asset-factory/dsp.ts';

const ROOT = process.cwd();
const PACKS_SRC = join(ROOT, 'packs-src');
const PUBLIC_PACKS = join(ROOT, 'public', 'packs');
const NOTICE = `${WATERMARK} — 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。`;

function computeDirSize(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) total += computeDirSize(full);
    else total += statSync(full).size;
  }
  return total;
}

if (!existsSync(PACKS_SRC)) {
  console.error('[pack:build] packs-src/ not found. Run `npm run assets:build` first.');
  process.exit(1);
}

const packDirs = readdirSync(PACKS_SRC, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(PACKS_SRC, entry.name))
  .filter((dir) => existsSync(join(dir, 'pack.json')));

let hasErrors = false;
for (const dir of packDirs) {
  const result = lintPackDir(dir);
  if (result.errors.length > 0) {
    hasErrors = true;
    console.error(`[pack:build] ${result.packId} failed lint:`);
    for (const err of result.errors) console.error(`  ERROR ${err}`);
  }
}
if (hasErrors) {
  console.error('[pack:build] Aborting build because lint failed.');
  process.exit(1);
}

rmSync(PUBLIC_PACKS, { recursive: true, force: true });
mkdirSync(PUBLIC_PACKS, { recursive: true });

const catalogPacks = [];
let totalAssets = 0;
let totalBytes = 0;

for (const dir of packDirs) {
  const result = lintPackDir(dir);
  const manifest = result.manifest!;
  const dest = join(PUBLIC_PACKS, manifest.id);
  cpSync(dir, dest, { recursive: true });
  const definitions = Object.fromEntries(manifest.items.filter((item) => item.path.endsWith('.json'))
    .map((item) => [item.id, JSON.parse(readFileSync(join(dir, item.path), 'utf8'))]));
  writeFileSync(join(dest, 'definitions.json'), JSON.stringify({ watermark: WATERMARK, definitions }));
  const sizeBytes = computeDirSize(dest);
  totalAssets += manifest.items.length;
  totalBytes += sizeBytes;
  catalogPacks.push({
    id: manifest.id,
    name: manifest.name,
    version: manifest.version,
    description: manifest.description,
    builtIn: manifest.builtIn,
    license: manifest.license,
    tags: manifest.tags,
    assetCount: manifest.items.length,
    sizeBytes,
    manifestUrl: `packs/${manifest.id}/pack.json`,
  });
  console.log(
    `[pack:build] published ${manifest.id} v${manifest.version}: ${manifest.items.length} assets, ${(sizeBytes / 1024 / 1024).toFixed(2)} MB`,
  );
}

catalogPacks.sort((a, b) => Number(b.builtIn) - Number(a.builtIn) || a.id.localeCompare(b.id));

const catalog = CatalogSchema.parse({
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
  packs: catalogPacks,
});
const catalogWithWatermark = {
  ...catalog,
  watermark: WATERMARK,
  notice: NOTICE,
};
writeFileSync(join(PUBLIC_PACKS, 'catalog.json'), JSON.stringify(catalogWithWatermark, null, 2), 'utf8');

console.log(
  `[pack:build] catalog.json written: ${catalogPacks.length} packs, ${totalAssets} assets, ${(totalBytes / 1024 / 1024).toFixed(2)} MB total. Watermark: ${WATERMARK}`,
);
