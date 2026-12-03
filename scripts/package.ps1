<#
.SYNOPSIS
    Empacota as skins TRIADE para implantação futura em Debian (Roundcube 1.6).
.DESCRIPTION
    Compila os estilos, copia somente as skins TRIADE e o plugin triade (nunca o
    Elastic nem o core do Roundcube) e gera dist/triade-skins-<versão>.tar.gz +
    SHA256SUMS.
    NÃO implanta nada: a instalação no servidor é manual, conforme
    docs/deploy-debian.md, e depende de aprovação e janela de mudança.
.PARAMETER SkipBuild
    Usa os .css já compilados.
.PARAMETER Identidade
    Empacota só uma identidade (ex.: tern): leva a base "triade" (obrigatória,
    pois a identidade a estende) + "triade_<identidade>" + o plugin, e inclui os
    trechos de configuração (piloto e final) para colar no config.inc.php, no
    padrão de produção: bloco if por HTTP_HOST. Sem o parâmetro, empacota todas.
.PARAMETER HostName
    Host do webmail do cliente (ex.: webmail.tern.com.br), usado na condição
    dos trechos. Sem ele, os trechos saem com um marcador para preencher.
.EXAMPLE
    .\scripts\package.ps1 -Identidade tern -HostName webmail.tern.com.br
#>
param([switch]$SkipBuild, [string]$Identidade, [string]$HostName)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

if (-not $SkipBuild) { & (Join-Path $PSScriptRoot 'build.ps1') }

$version = (Get-Content (Join-Path $LabRoot 'package.json') -Raw | ConvertFrom-Json).version
$Identidade = "$Identidade".Trim().ToLower() -replace '^triade_', ''
if ($Identidade -eq 'triade') { $Identidade = '' }
if ($Identidade -and -not (Test-Path (Join-Path $LabRoot "roundcube\skins\triade_$Identidade\meta.json"))) {
    throw "Identidade '$Identidade' não encontrada em roundcube/skins/triade_$Identidade"
}
$name = if ($Identidade) { "triade-$Identidade-$version" } else { "triade-skins-$version" }
$dist = Join-Path $LabRoot 'dist'
$stage = Join-Path $dist "stage\$name"
if (Test-Path (Join-Path $dist 'stage')) { Remove-Item (Join-Path $dist 'stage') -Recurse -Force }
New-Item -ItemType Directory -Force (Join-Path $stage 'skins') | Out-Null

$skins = Get-ChildItem (Join-Path $LabRoot 'roundcube\skins') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'meta.json') }
if ($Identidade) { $skins = $skins | Where-Object { $_.Name -in @('triade', "triade_$Identidade") } }
foreach ($s in $skins) {
    foreach ($required in 'styles\styles.css', 'styles\styles.min.css') {
        if (-not (Test-Path (Join-Path $s.FullName $required))) { throw "$($s.Name): falta $required (execute scripts/build.ps1)" }
    }
    Copy-Item $s.FullName (Join-Path $stage 'skins') -Recurse
}
New-Item -ItemType Directory -Force (Join-Path $stage 'plugins') | Out-Null
Copy-Item (Join-Path $LabRoot 'roundcube\plugins\triade') (Join-Path $stage 'plugins') -Recurse
Copy-Item (Join-Path $LabRoot 'docs\deploy-debian.md') (Join-Path $stage 'INSTALL.md')
Copy-Item (Join-Path $LabRoot 'roundcube\skins\triade\LICENSE.md') (Join-Path $stage 'LICENSE.md')

if ($Identidade) {
    # Roteiro específico do cliente, se existir (ex.: docs/implantacao-tern-papa1.md)
    Get-ChildItem (Join-Path $LabRoot 'docs') -Filter "implantacao-$Identidade-*.md" -ErrorAction SilentlyContinue |
        ForEach-Object { Copy-Item $_.FullName (Join-Path $stage $_.Name) }
    $skin = "triade_$Identidade"
    $tag = "$($Identidade.ToUpper())_TRIADE_SKIN"
    $webHost = if ($HostName) { $HostName.Trim().ToLower() } else { '<host-do-webmail>' }
    $cond = "if (strtolower(explode(':', `$_SERVER['HTTP_HOST'] ?? '', 2)[0]) === '$webHost') {"
    $common = @"
// Padrão do papa1: bloco if por HTTP_HOST dentro do /etc/roundcube/config.inc.php
// (include_host_config desligado). Cole no FINAL do arquivo, depois das definições
// globais de plugins/skins e dos blocos já existentes deste cliente.
// As listas (plugins, dont_override, skins_allowed) partem do valor atual: nada
// do global (password, xskin...) nem do cliente (ex.: tern_branding) é removido.
"@
    $final = @"
<?php
// $tag (final) - gerado por scripts/package.ps1 -Identidade $Identidade
$common
// Torna "$skin" a skin padrão e única deste host e impede a troca pelo usuário.
$cond
    `$config['skin'] = '$skin';
    `$config['skins_allowed'] = ['$skin'];
    `$config['dont_override'] = array_values(array_unique(array_merge((array) (`$config['dont_override'] ?? []), ['skin'])));
    `$config['plugins'] = array_values(array_unique(array_merge((array) (`$config['plugins'] ?? []), ['triade'])));
}
"@
    $pilot = @"
<?php
// $tag (piloto) - gerado por scripts/package.ps1 -Identidade $Identidade
$common
// NÃO troca a skin padrão: libera "$skin" em Configurações > Interface e ativa o
// plugin triade só neste host. Quem não escolher a skin não percebe nada.
// Lista de skins vazia = todas liberadas: aí não mexemos, para não restringir ninguém.
$cond
    if (!empty(`$config['skins_allowed'])) {
        `$config['skins_allowed'] = array_values(array_unique(array_merge((array) `$config['skins_allowed'], ['$skin'])));
    }
    `$config['plugins'] = array_values(array_unique(array_merge((array) (`$config['plugins'] ?? []), ['triade'])));
}
"@
    [IO.File]::WriteAllText((Join-Path $stage "trecho-config-$Identidade.php"), $final.Replace("`r`n", "`n"))
    [IO.File]::WriteAllText((Join-Path $stage "trecho-config-$Identidade-piloto.php"), $pilot.Replace("`r`n", "`n"))
}

# Manifesto com hash de cada arquivo
$manifest = Get-ChildItem $stage -Recurse -File | Sort-Object FullName | ForEach-Object {
    $rel = $_.FullName.Substring($stage.Length + 1) -replace '\\', '/'
    "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  $rel"
}
[IO.File]::WriteAllLines((Join-Path $stage 'MANIFEST.sha256'), $manifest)

$archive = Join-Path $dist "$name.tar.gz"
if (Test-Path $archive) { Remove-Item $archive -Force }
Push-Location (Join-Path $dist 'stage')
try {
    # tar do Windows (bsdtar); o do Git Bash, se vier antes no PATH, não entende caminhos C:\
    & (Join-Path $env:SystemRoot 'System32\tar.exe') -czf $archive $name
    if ($LASTEXITCODE -ne 0) { throw 'tar falhou' }
} finally { Pop-Location }
Remove-Item (Join-Path $dist 'stage') -Recurse -Force

$hash = (Get-FileHash $archive -Algorithm SHA256).Hash.ToLower()
[IO.File]::WriteAllText((Join-Path $dist 'SHA256SUMS'), "$hash  $name.tar.gz`n")
Write-LabOk "Pacote: dist\$name.tar.gz ($([math]::Round((Get-Item $archive).Length / 1KB)) KiB)"
Write-LabOk "SHA256: $hash"
Write-Host '  Instalação: ver INSTALL.md dentro do pacote (docs/deploy-debian.md).'
