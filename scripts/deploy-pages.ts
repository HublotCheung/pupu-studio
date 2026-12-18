/* Hublot_Cheung */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WATERMARK = 'Hublot_Cheung';
const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[deploy:pages] dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

const remote = execSync('git remote get-url origin', { cwd: ROOT }).toString().trim();
const tmp = mkdtempSync(join(tmpdir(), 'pupu-pages-'));
try {
  cpSync(DIST, tmp, { recursive: true });
  writeFileSync(join(tmp, '.nojekyll'), `${WATERMARK}\n`, 'utf8');
  const run = (cmd: string) => execSync(cmd, { cwd: tmp, stdio: 'inherit' });
  run('git init -b gh-pages');
  run('git add -A');
  run(`git commit -m "deploy: GitHub Pages (${WATERMARK})"`);
  run(`git remote add origin ${remote}`);
  run('git push -f origin gh-pages');
  console.log(`[deploy:pages] pushed dist/ to gh-pages branch. Watermark: ${WATERMARK}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
