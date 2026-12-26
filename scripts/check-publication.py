"""Check names, file contents and ZIP members before publication (Python 3)."""
import argparse
import html
import io
import os
from pathlib import Path
import subprocess
import sys
import unicodedata
import urllib.parse
import zipfile

def git(*args):
    return subprocess.check_output(["git", *args])

def normalize(text):
    return unicodedata.normalize("NFKC", text).casefold()

def policy():
    saved = subprocess.run(["git","config","--local","--get-all","pupu.publicationTerms"],capture_output=True, text=True)
    if saved.returncode not in (0,1):
        raise ValueError("Could not read local publication settings")
    values = saved.stdout+"\n"+os.environ.get("PUPU_PUBLICATION_TERMS","")
    terms = {normalize(v.strip()) for v in values.splitlines() if v.strip()}
    if not terms:
        raise ValueError("Configure private publication terms before releasing (see the maintainer guide).")
    return terms

class Audit:
    def __init__(self, terms):
        self.terms = terms
        self.bytes = [t.encode(e) for t in terms for e in ("utf-8","utf-16le","utf-16be")]
        self.hits = []
        self.files = self.members = 0

    def matches(self, s):
        return any(term in s for term in self.terms)

    def scan(self, path, data, depth=0):
        self.files += 1
        name = normalize(urllib.parse.unquote(path))
        restricted_name = self.matches(name)
        lowered = data.lower()
        hit = restricted_name or any(t in lowered for t in self.bytes)
        if not hit and b"\0" not in data[:8192]:
            try:
                content = data.decode("utf-8-sig")
                hit = self.matches(normalize(html.unescape(urllib.parse.unquote(content))))
            except UnicodeDecodeError:
                pass
        if hit:
            self.hits.append("[restricted filename]" if restricted_name else path)
        if data.startswith((b'PK\x03\x04', b'PK\x05\x06')) or name.endswith('.zip'):
            if depth >= 5:
                raise ValueError("Archive nesting exceeds inspection limit")
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                entries=archive.infolist()
                if sum(e.file_size for e in entries)>256*1024**2 or len(entries)>10000:
                    raise ValueError("Archive exceeds inspection limit")
                for entry in entries:
                    self.members += 1
                    self.scan(path+"!"+entry.filename, b"" if entry.is_dir() else archive.read(entry),depth+1)

    def tree(self, ref):
        target=git("rev-parse","--verify",ref+"^{tree}").decode().strip()
        entries=git("ls-tree","-rz","--full-tree",target).split(b"\0")
        with subprocess.Popen(["git","cat-file","--batch"],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as reader:
            try:
                for entry in filter(None,entries):
                    head,path=entry.split(b"\t",1)
                    _,kind,oid=head.split()
                    if kind!=b"blob": raise ValueError("A nested repository needs a separate audit")
                    reader.stdin.write(oid+b"\n");reader.stdin.flush()
                    stored,typ,size=reader.stdout.readline().split()
                    if stored!=oid or typ!=b"blob": raise ValueError("Git object unavailable")
                    content=reader.stdout.read(int(size))
                    if len(content)!=int(size) or reader.stdout.read(1)!=b"\n": raise ValueError("Incomplete Git object")
                    self.scan(os.fsdecode(path),content)
            finally:
                reader.stdin.close()
            if reader.wait(): raise ValueError("Git object reader failed")

    def disk(self, p):
        self.scan(str(p),os.fsencode(os.readlink(p)) if p.is_symlink() else p.read_bytes())

def install_hook():
    if subprocess.run(["git","config","--get","core.hooksPath"],stdout=subprocess.DEVNULL).returncode==0:
        raise ValueError("A custom hooks directory is configured. Integrate the check into your existing pre-push hook.")
    path=Path(os.fsdecode(git("rev-parse","--git-path","hooks/pre-push").strip()))
    hook='#!/bin/sh\nexec python3 scripts/check-publication.py --pre-push "$1"\n'
    if path.exists() or path.is_symlink():
        if not path.is_symlink() and path.read_text()==hook and os.access(path,os.X_OK):return
        raise ValueError("An existing pre-push hook was left untouched.")
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("x") as out:out.write(hook)
    path.chmod(0o755)

def check_push(a,remote):
    checked=set()
    for line in sys.stdin:
        _,local,ref,old=line.split()
        if set(local)=={"0"}:continue
        a.scan("outgoing reference name",ref.encode())
        if git("cat-file","-t",local).strip()==b"tag":
            a.scan("outgoing tag message",git("cat-file","tag",local))
        exclude=["^"+old] if set(old)!={"0"} else ["--not","--remotes="+remote]
        commits=git("rev-list",local,*exclude).decode().splitlines()
        for commit in commits+[git("rev-parse",local+"^{commit}").decode().strip()]:
            if commit not in checked:
                checked.add(commit)
                a.scan("outgoing commit message",git("show","-s","--format=%B",commit))
                a.tree(commit)
            if a.hits:return

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument("--ref",help="Inspect an immutable Git tree instead of the working tree")
    modes.add_argument("--install-hook",action="store_true",help="Install the local pre-push gate without replacing other hooks")
    modes.add_argument("--pre-push",metavar="REMOTE",help="Check new commits described on the Git hook input")
    parser.add_argument("--dist",action="store_true",help="Also inspect the built public site")
    args=parser.parse_args()
    os.chdir(os.fsdecode(git("rev-parse","--show-toplevel").rstrip(b"\n")))
    a=Audit(policy())
    if args.install_hook:
        install_hook()
        print("Local pre-push publication check is installed.")
        return 0
    if args.pre_push:check_push(a,args.pre_push)
    elif args.ref:a.tree(args.ref)
    else:
        for raw in filter(None,git("ls-files","-coz","--exclude-standard").split(b"\0")):
            p=Path(os.fsdecode(raw))
            if p.exists() or p.is_symlink():a.disk(p)
    if args.dist:
        if not Path("dist/index.html").is_file():raise ValueError("Build dist/ before auditing it")
        for p in Path("dist").rglob("*"):
            if p.is_file() or p.is_symlink():a.disk(p)
    print(f"Checked {a.files} entries, including {a.members} ZIP members. Matches: {len(a.hits)}.")
    if a.hits:
        print("\n".join(a.hits[:30]),file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    try:sys.exit(main())
    except (ValueError,OSError,zipfile.BadZipFile,subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
