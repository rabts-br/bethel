# Bethel portatil para agentes e automacao (Windows). Sem administrador, sem instalar, sem abrir janela.
# Uso:  irm https://bethel.rabts.com/install.ps1 | iex
# Com opcoes:  & ([scriptblock]::Create((irm https://bethel.rabts.com/install.ps1))) -Dir .\bethel -Templates
param([string]$Dir = ".\bethel", [switch]$Templates, [switch]$Preview)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8   # caminhos com acento chegam certos a quem le a saida
$ProgressPreference = "SilentlyContinue"   # a barra de progresso deixa o download muito lento
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$site = "https://bethel.rabts.com"
$channel = if ($Preview) { "preview" } else { "stable" }
$release = (Invoke-RestMethod "$site/download/manifest.json").$channel
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("bethel-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force $tmp | Out-Null
try {
  function Get-BethelFile($suffix, $out) {
    $f = $release.files | Where-Object { $_.name.EndsWith($suffix) } | Select-Object -First 1
    if (-not $f) { throw "arquivo nao publicado: $suffix" }
    Invoke-WebRequest "$site$($f.url)" -OutFile $out -UseBasicParsing
    if ((Get-FileHash $out -Algorithm SHA256).Hash -ne $f.sha256) { throw "arquivo corrompido: $($f.name)" }
  }
  Write-Host "Bethel $($release.version) -> $Dir"
  Get-BethelFile "windows-x86_64.zip" "$tmp\pkg.zip"
  New-Item -ItemType Directory -Force $Dir | Out-Null
  $Dir = (Resolve-Path $Dir).Path
  Expand-Archive "$tmp\pkg.zip" -DestinationPath $Dir -Force
  New-Item -ItemType File -Force "$Dir\_sc_" | Out-Null   # modo portatil
  if ($Templates) {
    Get-BethelFile "export-templates.tpz" "$tmp\templates.zip"
    Expand-Archive "$tmp\templates.zip" -DestinationPath "$tmp\t" -Force
    $target = "$Dir\editor_data\export_templates\$($release.version -replace '-', '.')"
    New-Item -ItemType Directory -Force $target | Out-Null
    Copy-Item "$tmp\t\templates\*" $target -Recurse -Force
  }
  Write-Host "Pronto. Executavel (use o _console para ler a saida):"
  Write-Output "$Dir\Bethel_console.exe"
} finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
