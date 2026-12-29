#!/usr/bin/env python3
"""Gera site/agentes/index.html (a partir de site/llms.txt) e site/loja/index.html."""
import html, pathlib, re, unicodedata

SITE = pathlib.Path(__file__).resolve().parents[1] / "site"

def page(title, description, current, body):
    link = lambda href, text, key: f'<a href="{href}"{" aria-current=page" if key == current else ""}>{text}</a>'
    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="icon" href="../bethel-icon.svg">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../pagina.css?v=1">
</head>
<body>
<header><a class="brand" href="../"><img src="../bethel-icon.svg" alt="">bethel</a>
<div class="links">{link("../loja/", "Loja", "loja")}{link("../agentes/", "Agentes", "agentes")}{link("../docs/", "Documentação", "docs")}<a class="dl" href="../download/">Baixar</a></div></header>
{body}
<footer><span>Home of creation.</span><a href="../">bethel.rabts.com</a></footer>
</body>
</html>
'''

def slug(text):
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")

def agents():
    out, nav, code = [], [], False
    for line in (SITE / "llms.txt").read_text(encoding="utf-8").split("\n"):
        if line.startswith("    ") or (code and line == ""):
            if not code:
                out.append("<pre>"); code = True
            out.append(html.escape(line[4:])); continue
        if code:
            while out[-1] == "": out.pop()
            out.append("</pre>"); code = False
        if line.startswith("## "):
            text = line[3:]
            short = re.sub(r"^\d+\. |\s*\(.*\)$", "", text)
            nav.append(f'<a href="#{slug(text)}">{html.escape(short)}</a>')
            out.append(f'<h2 id="{slug(text)}">{html.escape(text)}</h2>')
        elif line and not line.startswith("# "):
            text = re.sub(r"(https://[^\s<]+[^\s<.,)])", r'<a href="\1">\1</a>', html.escape(line))
            out.append("<p>" + re.sub(r"`([^`]+)`", r"<code>\1</code>", text) + "</p>")
    if code: out.append("</pre>")
    body = f'''<div class="grid">
<nav>{"".join(nav)}</nav>
<main>
<div class="hero"><h1>Feita para <em>agentes</em></h1>
<p class="lead">Sua IA baixa, cria, joga e confere o jogo sozinha. Esta página é o passo a passo que ela segue; <a href="/llms.txt">em texto puro aqui</a>.</p></div>
''' + "\n".join(out) + "\n</main>\n</div>"
    (SITE / "agentes/index.html").write_text(page("Bethel para agentes de IA", "Baixe a Bethel com um comando e crie jogos sem abrir janela.", "agentes", body), encoding="utf-8")

STORE = '''<main class="wrap">
<div class="hero"><h1>Comece de um jogo <em>pronto</em></h1>
<p class="lead">Modelos e pacotes gratuitos, livres para qualquer uso (CC0). No programa: Asset Store → Source → Loja Bethel.</p></div>
<h2>Modelos de jogo</h2>
<div class="cards" id="template"></div>
<h2>Pacotes</h2>
<div class="cards" id="pack"></div>
<noscript><p>Ative o JavaScript para ver os itens.</p></noscript>
</main>
<script>
const make = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
fetch('catalog.json').then(r => r.json()).then(items => {
  for (const i of items) {
    const command = i.type === 'template' ? `bethel --bethel-new ${i.slug} ./jogo` : `bethel --bethel-store install ${i.slug} ./jogo`;
    const card = make('article', {className: 'card', id: i.slug});
    if (i.thumbnail) card.append(make('img', {src: `img/${i.slug}.png`, alt: i.title, loading: 'lazy'}));
    card.append(make('div', {className: 'body'},
      make('h3', {textContent: i.title}), make('p', {textContent: i.description}),
      make('code', {textContent: command}), make('small', {textContent: `${i.license} · ${Math.max(1, Math.round(i.size / 1024))} KB`}),
      make('a', {className: 'btn', href: `files/${i.file_url.split('/').pop()}`, textContent: 'Baixar'})));
    document.getElementById(i.type).append(card);
  }
}).catch(() => document.querySelector('main').append(make('p', {textContent: 'Não consegui carregar a loja agora.'})));
</script>'''

if __name__ == "__main__":
    agents()
    (SITE / "loja/index.html").write_text(page("Loja Bethel", "Modelos de jogo e pacotes gratuitos para a Bethel.", "loja", STORE), encoding="utf-8")
    print("Páginas geradas")
