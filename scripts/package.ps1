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
#>
param([switch]$SkipBuild)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

if (-not $SkipBuild) { & (Join-Path $PSScriptRoot 'build.ps1') }

$version = (Get-Content (Join-Path $LabRoot 'package.json') -Raw | ConvertFrom-Json).version
$name = "triade-skins-$version"
$dist = Join-Path $LabRoot 'dist'
$stage = Join-Path $dist "stage\$name"
if (Test-Path (Join-Path $dist 'stage')) { Remove-Item (Join-Path $dist 'stage') -Recurse -Force }
New-Item -ItemType Directory -Force (Join-Path $stage 'skins') | Out-Null

$skins = Get-ChildItem (Join-Path $LabRoot 'roundcube\skins') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'meta.json') }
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
    & tar.exe -czf $archive $name
    if ($LASTEXITCODE -ne 0) { throw 'tar falhou' }
} finally { Pop-Location }
Remove-Item (Join-Path $dist 'stage') -Recurse -Force

$hash = (Get-FileHash $archive -Algorithm SHA256).Hash.ToLower()
[IO.File]::WriteAllText((Join-Path $dist 'SHA256SUMS'), "$hash  $name.tar.gz`n")
Write-LabOk "Pacote: dist\$name.tar.gz ($([math]::Round((Get-Item $archive).Length / 1KB)) KiB)"
Write-LabOk "SHA256: $hash"
Write-Host '  Instalação: ver INSTALL.md dentro do pacote (docs/deploy-debian.md).'
