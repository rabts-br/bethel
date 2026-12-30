#!/usr/bin/env python3
"""Roda no servidor: baixa as versões publicadas e atualiza a página de download, o aviso de
atualização do editor (versions.json) e os modelos de exportação (mirrorlist/).

Uso: sync.py <dono/repositorio> <raiz-do-site>
"""
import hashlib, json, pathlib, re, shutil, sys, urllib.request

repo, root = sys.argv[1], pathlib.Path(sys.argv[2])
SITE = "https://bethel.rabts.com"


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "bethel-sync"}), timeout=300)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data), encoding="utf-8")
    tmp.chmod(0o644)
    tmp.replace(path)


def key(tag):
    m = re.fullmatch(r"v(\d+)\.(\d+)(?:\.(\d+))?-(dev|beta|rc|stable)(\d*)", tag)
    if not m:
        return None
    kinds = {"dev": 0, "beta": 1, "rc": 2, "stable": 3}
    return (int(m[1]), int(m[2]), int(m[3] or 0), kinds[m[4]], int(m[5] or 0))


releases = json.load(get(f"https://api.github.com/repos/{repo}/releases?per_page=30"))
releases = sorted((r for r in releases if not r["draft"] and key(r["tag_name"])
                   and any(a["name"] == "SHA256SUMS" for a in r["assets"])),
                  key=lambda r: key(r["tag_name"]), reverse=True)
stable = next((r for r in releases if not r["prerelease"]), None)
preview = next((r for r in releases if r["prerelease"]
                and (not stable or key(r["tag_name"]) > key(stable["tag_name"]))), None)
if not stable and not preview:
    sys.exit("nenhum lançamento completo ainda")

files_root = root / "download" / "files"
manifest = {}
for channel, rel in (("stable", stable), ("preview", preview)):
    if not rel:
        continue
    version = rel["tag_name"][1:]
    folder = files_root / version
    folder.mkdir(parents=True, exist_ok=True)
    folder.chmod(0o755)
    assets = {a["name"]: a for a in rel["assets"]}
    lines = get(assets["SHA256SUMS"]["browser_download_url"]).read().decode().splitlines()
    files = []
    for digest, name in (line.split() for line in lines):
        # BUILD e MODELOS são marcas internas, não são downloads
        if name in ("BUILD", "MODELOS") or name not in assets or name != pathlib.Path(name).name:
            continue
        dest = folder / name
        mark = folder / f".{name}.sha256"   # soma do arquivo que está no disco
        if not dest.exists() or dest.stat().st_size != assets[name]["size"] or not mark.exists() or mark.read_text() != digest:
            part = folder / (name + ".part")
            with get(assets[name]["browser_download_url"]) as src, open(part, "wb") as out:
                shutil.copyfileobj(src, out)
            h = hashlib.sha256()
            with open(part, "rb") as f:
                for block in iter(lambda: f.read(1 << 20), b""):
                    h.update(block)
            if h.hexdigest() != digest:
                part.unlink()
                sys.exit(f"soma de verificação não confere: {name}")
            part.chmod(0o644)
            part.replace(dest)
            mark.write_text(digest)
        # o "?v=" muda quando o conteúdo muda, para nenhum cache entregar o arquivo antigo
        files.append({"name": name, "url": f"/download/files/{version}/{name}?v={digest[:12]}", "size": dest.stat().st_size, "sha256": digest})
    manifest[channel] = {"version": version, "date": rel["published_at"][:10], "files": files}
    # revisão da Bethel (mesma versão do motor, com melhorias nossas)
    if "BUILD" in assets:
        manifest[channel]["build"] = int(get(assets["BUILD"]["browser_download_url"]).read().decode().strip())
    tpz = next((f for f in files if f["name"].endswith(".tpz")), None)
    if tpz:
        write(root / "mirrorlist" / f"{version.replace('-', '.')}.json",
              {"mirrors": [{"name": "Bethel", "url": SITE + tpz["url"]}]})

feed = {}
for channel in ("preview", "stable"):
    if channel in manifest:
        number, label = manifest[channel]["version"].split("-")
        feed.setdefault(number, []).append({"name": label})
write(root / "versions.json", [{"name": n, "releases": r} for n, r in
                               sorted(feed.items(), key=lambda i: [int(x) for x in i[0].split(".")], reverse=True)])
write(root / "download" / "manifest.json", manifest)

# apaga versões antigas para não encher o disco
keep = {m["version"] for m in manifest.values()}
for folder in files_root.iterdir():
    if folder.is_dir() and folder.name not in keep:
        shutil.rmtree(folder)
print("ok", {c: m["version"] for c, m in manifest.items()})
