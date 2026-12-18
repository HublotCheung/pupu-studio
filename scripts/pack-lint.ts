/* Hublot_Cheung */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lintPackDir } from './pack-utils.ts';

const PACKS_ROOT = join(process.cwd(), 'packs-src');

if (!existsSync(PACKS_ROOT)) {
  console.error('[pack:lint] packs-src/ not found. Run `npm run assets:build` first.');
  process.exit(1);
}

const packDirs = readdirSync(PACKS_ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(PACKS_ROOT, entry.name))
  .filter((dir) => existsSync(join(dir, 'pack.json')));

if (packDirs.length === 0) {
  console.error('[pack:lint] No packs found in packs-src/.');
  process.exit(1);
}

let errorCount = 0;
let warningCount = 0;

for (const dir of packDirs) {
  const result = lintPackDir(dir);
  const itemCount = result.manifest?.items.length ?? 0;
  console.log(
    `[pack:lint] ${result.packId}: ${itemCount} items, ${result.errors.length} errors, ${result.warnings.length} warnings`,
  );
  for (const err of result.errors) {
    console.error(`  ERROR   ${err}`);
    errorCount += 1;
  }
  for (const warn of result.warnings) {
    console.warn(`  WARNING ${warn}`);
    warningCount += 1;
  }
  if (result.manifest) {
    const licenseCounts = new Map<string, number>();
    for (const item of result.manifest.items) {
      licenseCounts.set(item.license, (licenseCounts.get(item.license) ?? 0) + 1);
    }
    console.log(
      `  licenses: ${[...licenseCounts.entries()].map(([k, v]) => `${k}=${v}`).join(', ')}`,
    );
  }
}

void readFileSync;
if (errorCount > 0) {
  console.error(`[pack:lint] FAILED with ${errorCount} errors and ${warningCount} warnings.`);
  process.exit(1);
}
console.log(`[pack:lint] PASSED (${packDirs.length} packs, ${warningCount} warnings).`);
