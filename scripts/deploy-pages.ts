/* Hublot_Cheung */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WATERMARK = 'Hublot_Cheung';
const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[deploy:pages] dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

const read=(args:string[])=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8'}).trim();
execFileSync('python3',['scripts/check-publication.py','--ref','HEAD','--dist'],{cwd:ROOT,stdio:'inherit'});
const remote=read(['remote','get-url','origin']), source=read(['rev-parse','HEAD']);
const existing=read(['ls-remote','--heads','origin','gh-pages']);
const tmp = mkdtempSync(join(tmpdir(), 'pupu-pages-'));
try {
  const run=(...args:string[])=>execFileSync('git',args,{cwd:tmp,stdio:'inherit'});
  if(existing){
    run('clone','--quiet','--depth=1','--branch','gh-pages','--single-branch',remote,'.');
    // Replace only the generated site in this disposable checkout; keep publishing history and the custom domain.
    for(const entry of readdirSync(tmp))if(!['.git','CNAME'].includes(entry))rmSync(join(tmp,entry),{recursive:true,force:true});
  }else{run('init','-b','gh-pages');run('remote','add','origin',remote);}
  cpSync(DIST, tmp, { recursive: true });
  writeFileSync(join(tmp, '.nojekyll'), `${WATERMARK}\n`, 'utf8');
  writeFileSync(join(tmp,'release.json'),JSON.stringify({source,author:WATERMARK})+'\n');
  run('add','-A');
  if(execFileSync('git',['diff','--cached','--name-only'],{cwd:tmp,encoding:'utf8'}).trim()){
    run('commit','--quiet','-m',`Publish studio ${source.slice(0,10)} (${WATERMARK})`);
    run('push','origin','HEAD:refs/heads/gh-pages');
  }
  console.log(`[deploy:pages] gh-pages source: ${source}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
