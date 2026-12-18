/* Hublot_Cheung */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { WATERMARK } from './asset-factory/dsp.ts';

const ROOT = process.cwd();
const SOURCE = join(ROOT, 'packs-src', 'lofi-essentials');
const OUT_DIR = join(ROOT, 'public', 'examples');
const OUT_FILE = join(OUT_DIR, 'example-local-pack.zip');

if (!existsSync(SOURCE)) {
  console.error('[examples:build] packs-src/lofi-essentials not found. Run `npm run assets:build` first.');
  process.exit(1);
}

const sourceManifest = JSON.parse(readFileSync(join(SOURCE, 'pack.json'), 'utf8')) as {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  license: string;
  sourceUrl: string;
  tags: string[];
  builtIn: boolean;
  items: Record<string, unknown>[];
};

const chosen = sourceManifest.items.slice(0, 4);
const files: Record<string, Uint8Array> = {};
for (const item of chosen) {
  const path = String(item.path);
  files[path] = new Uint8Array(readFileSync(join(SOURCE, path)));
}
const manifest = {
  schemaVersion: 1,
  id: 'example-local-pack',
  name: 'Example Local Pack',
  version: '1.0.0',
  description: 'Small example pack for testing local Pack import in the Asset Library.',
  author: 'Hublot_Cheung',
  license: 'User-Provided',
  sourceUrl: 'local://example-local-pack',
  attribution: 'Example local pack',
  tags: ['local', 'example'],
  builtIn: false,
  watermark: WATERMARK,
  items: chosen.map((item) => ({
    ...item,
    license: 'User-Provided',
    author: 'Hublot_Cheung',
    sourceUrl: `local://example-local-pack/${String(item.id)}`,
  })),
};
files['pack.json'] = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
files['LICENSE.txt'] = new TextEncoder().encode(
  `Watermark: ${WATERMARK}\nExample local pack for non-commercial learning exchange only.\n本项目非商业用途，仅供互相学习交流。\n`,
);
const zipped = zipSync(files, { level: 0 });
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_FILE, Buffer.from(zipped));
console.log(
  `[examples:build] wrote public/examples/example-local-pack.zip (${(zipped.length / 1024).toFixed(1)} KB, ${chosen.length} assets, watermark ${WATERMARK})`,
);
