/* Hublot_Cheung */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const WATERMARK = 'Hublot_Cheung';
const NOTICE_LINE = `Watermark: ${WATERMARK} — 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。`;

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'packs-src', 'public']);
const TARGET_DIRS = ['src', 'scripts', 'docs', '.github'];
const ROOT_FILES = [
  '.gitignore',
  'index.html',
  'tsconfig.json',
  'vitest.config.ts',
  'vite.config.ts',
  'README.md',
  'README.zh-CN.md',
  'LICENSE',
  'NOTICE',
];

function walk(dir: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push(full);
  }
}

function applyWatermark(filePath: string): boolean {
  const rel = relative(ROOT, filePath);
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  if (rel === 'scripts/watermark.ts') return false;
  let content = readFileSync(filePath, 'utf8');
  if (content.includes(WATERMARK)) return false;

  if (['ts', 'tsx', 'css', 'js', 'mjs'].includes(ext)) {
    content = `/* ${WATERMARK} */\n${content}`;
  } else if (ext === 'html') {
    content = content.replace(/^(<!doctype html>\s*)/i, `$1<!-- ${WATERMARK} -->\n`);
    if (!content.includes(WATERMARK)) content = `<!-- ${WATERMARK} -->\n${content}`;
  } else if (['yml', 'yaml'].includes(ext) || filePath.endsWith('.gitignore')) {
    content = `# ${WATERMARK}\n${content}`;
  } else if (ext === 'json') {
    content = `// ${WATERMARK}\n${content}`;
  } else if (ext === 'md') {
    content = `${content}\n\n---\n\n<sub>${NOTICE_LINE}</sub>\n`;
  } else {
    content = `${content}\n${NOTICE_LINE}\n`;
  }
  writeFileSync(filePath, content, 'utf8');
  console.log(`[watermark] applied: ${rel}`);
  return true;
}

const files: string[] = [];
for (const dir of TARGET_DIRS) walk(join(ROOT, dir), files);
for (const file of ROOT_FILES) {
  const full = join(ROOT, file);
  if (existsSync(full)) files.push(full);
}
let changed = 0;
for (const file of files) {
  if (applyWatermark(file)) changed += 1;
}
console.log(`[watermark] done: ${changed} file(s) updated. Watermark: ${WATERMARK}`);
