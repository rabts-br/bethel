#!/usr/bin/env python3
"""Gera a Loja Bethel em site/loja/ (arquivos estáticos).

    python3 engine/store/build.py

Itens: os modelos de engine/templates/ e os pacotes desta pasta. As miniaturas ficam em site/loja/img/.
A saída segue o formato que a aba de recursos do editor lê (api/v1) e um catalog.json para as ferramentas.
"""
import hashlib, io, json, os, pathlib, random, shutil, struct, wave, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "site/loja"
SITE = os.environ.get("BETHEL_SITE") or "https://bethel.rabts.com"   # outro endereço só para testes
VERSION = "1.0"
PACKS = {
    "controles-de-toque": ("Controles de toque", "Direcional e botão para jogos de celular."),
    "sons-de-jogo": ("Sons de jogo", "Pulo, moeda, acerto, clique e vitória em WAV."),
}

def tone(freqs, seconds, volume=0.35, noise=0.0):
    """Onda curta gerada por código (sem material de terceiros)."""
    rate, rnd, phase = 22050, random.Random(1), 0.0
    total = int(rate * seconds)
    frames = bytearray()
    for i in range(total):
        t = i / total
        f = freqs[min(int(t * len(freqs)), len(freqs) - 1)]
        phase += f / rate
        square = 1.0 if phase % 1 < 0.5 else -1.0
        value = (square * (1 - noise) + rnd.uniform(-1, 1) * noise) * volume * (1 - t) ** 1.5
        frames += struct.pack("<h", int(value * 32767))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(bytes(frames))
    return buf.getvalue()

SOUNDS = {
    "pulo.wav": lambda: tone([220 + 30 * i for i in range(14)], 0.22),
    "moeda.wav": lambda: tone([988, 1319, 1319, 1319], 0.28),
    "acerto.wav": lambda: tone([160, 120, 90, 70], 0.25, noise=0.6),
    "clique.wav": lambda: tone([660], 0.06),
    "vitoria.wav": lambda: tone([523, 659, 784, 1047, 1047], 0.7),
}

def make_zip(path, files):
    """zip reproduzível: mesma entrada, mesmo SHA-256."""
    with zipfile.ZipFile(path, "w") as z:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, files[name])

def dump(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

def items():
    base = ROOT / "engine/templates"
    for slug, info in json.loads((base / "index.json").read_text(encoding="utf-8")).items():
        files = {f.name: f.read_bytes() for f in (base / slug).iterdir() if f.is_file()}
        yield slug, "template", info["title"], info["description"], files
    for slug, (title, description) in PACKS.items():
        folder = ROOT / "engine/store" / slug
        files = {f"packs/{slug}/{f.name}": f.read_bytes() for f in folder.iterdir() if f.is_file()}
        if slug == "sons-de-jogo":
            files.update({f"packs/{slug}/{name}": make() for name, make in SOUNDS.items()})
        yield slug, "pack", title, description, files

def main():
    for sub in ("api", "files"):
        shutil.rmtree(OUT / sub, ignore_errors=True)
    (OUT / "files").mkdir(parents=True)
    api = OUT / "api/v1"
    publisher = {"name": "Bethel", "slug": "rabts", "verified": True}
    catalog, hits = [], {"template": [], "pack": []}
    for slug, kind, title, description, files in items():
        name = f"{slug}-{VERSION}.zip"
        make_zip(OUT / "files" / name, files)
        data = (OUT / "files" / name).read_bytes()
        sha = hashlib.sha256(data).hexdigest()
        url = f"{SITE}/loja/files/{name}"
        thumb = f"{SITE}/loja/img/{slug}.png" if (OUT / "img" / f"{slug}.png").exists() else ""
        catalog.append({"slug": slug, "type": kind, "title": title, "description": description, "version": VERSION,
            "file_url": url, "size": len(data), "sha256": sha, "license": "CC0-1.0", "thumbnail": thumb})
        asset = {"name": title, "slug": slug, "publisher": publisher, "license_type": "CC0",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/", "reviews_score": 0,
            "store_url": f"{SITE}/loja/#{slug}", "thumbnail": thumb}
        hits[kind].append({"asset": asset})
        dump(api / "assets" / f"{slug}.json", {**asset, "body_bbcode": description, "source": "https://github.com/rabts-br/bethel",
            "tags": [{"display_name": "Modelo" if kind == "template" else "Pacote", "slug": kind}]})
        dump(api / "releases" / f"{slug}.json", [{"download_url": url, "version": VERSION, "stable": True,
            "min_godot_version": "4.8", "max_godot_version": None, "changes_bbcode": "", "sha256": sha}])
    dump(OUT / "catalog.json", catalog)
    dump(api / "index.json", {"name": "Bethel"})
    dump(api / "tags.json", [{"display_name": "Pacote", "slug": "pack"}, {"display_name": "Modelo", "slug": "template"}])
    dump(api / "licenses.json", [{"type": "CC0"}])
    for number, kind in (("0", "pack"), ("1", "template")):
        dump(api / f"search-{number}.json", {"count": len(hits[kind]), "hits": hits[kind]})
    print(f"Loja gerada: {len(catalog)} itens")

if __name__ == "__main__":
    main()
