# Bethel

Home of creation.

Engine de jogos 2D e 3D da Rabts — https://bethel.rabts.com

## Como funciona

A Bethel é uma versão modificada do [Godot Engine](https://godotengine.org) (licença MIT). Este repositório não
guarda o código da engine: guarda a marca e o que é aplicado sobre o código original a cada versão.

- `engine/rebrand.py` — aplica a marca Bethel sobre uma cópia limpa do código original
- `engine/ci/` — empacotamento para Windows, macOS e Linux
- `brand/` — logo, ícones e tela de abertura
- `server/sync.py` — publica no site as versões lançadas
- `site/` — a página

A automação (`.github/workflows/build.yml`) procura versões novas quatro vezes por dia, compila e publica em
[Releases](../../releases).

## Licenças

O Godot Engine é Copyright (c) 2014-present Godot Engine contributors e (c) 2007-2014 Juan Linietsky,
Ariel Manzur, sob a licença MIT. A Rabts não é afiliada ao projeto Godot nem endossada por ele.
Fonte Plus Jakarta Sans: OFL (`brand/FONT-LICENSE.txt`). Personagem da página: Microsoft Rocketbox (MIT).

## Conector MCP para agentes

`site/mcp/bethel-mcp.mjs` (arquivo único, Node 18+). Teste de ponta a ponta:

    BETHEL_PATH=/caminho/do/editor node tests/mcp.test.mjs
