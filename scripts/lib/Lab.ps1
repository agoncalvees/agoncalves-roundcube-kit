# TRIADE Webmail - funções comuns dos scripts do laboratório (dot-source).
# Compatível com Windows PowerShell 5.1 e PowerShell 7.
#
# Docker: usa "docker" do Windows se existir; caso contrário usa o Docker Engine
# de uma distro WSL2 (detectada automaticamente ou definida em
# $env:TRIADE_WSL_DISTRO). A escolha fica em .lab/local.json (não versionado).

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$env:WSL_UTF8 = '1'

$script:LabRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$script:LabStateDir = Join-Path $script:LabRoot '.lab'
$script:LabStateFile = Join-Path $script:LabStateDir 'local.json'
$script:RoundcubeImage = 'roundcube/roundcubemail:1.6.20-apache'
$script:LabDockerTarget = $null

function Write-LabStep([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }
function Write-LabOk([string]$Message) { Write-Host "  OK  $Message" -ForegroundColor Green }
function Write-LabWarn([string]$Message) { Write-Host "  !!  $Message" -ForegroundColor Yellow }

function Get-LabDockerTarget {
    $ErrorActionPreference = 'Continue'  # stderr do wsl.exe não deve abortar (PS 5.1)
    if ($script:LabDockerTarget) { return $script:LabDockerTarget }

    if (Get-Command docker -ErrorAction SilentlyContinue) {
        $script:LabDockerTarget = @{ Mode = 'native'; Distro = $null; Root = $script:LabRoot }
        return $script:LabDockerTarget
    }

    $distro = $env:TRIADE_WSL_DISTRO
    if (-not $distro -and (Test-Path $script:LabStateFile)) {
        $distro = (Get-Content $script:LabStateFile -Raw | ConvertFrom-Json).wslDistro
    }
    if (-not $distro) {
        $candidates = @(wsl.exe -l -q 2>$null | ForEach-Object { ($_ -replace "`0", '').Trim() } | Where-Object { $_ })
        foreach ($c in $candidates) {
            $null = wsl.exe -d $c -e sh -c 'command -v docker >/dev/null && docker info >/dev/null 2>&1' 2>$null
            if ($LASTEXITCODE -eq 0) { $distro = $c; break }
        }
    }
    if (-not $distro) {
        throw 'Docker nao encontrado no Windows nem em nenhuma distro WSL2. Veja README.md > Pre-requisitos.'
    }
    if (-not (Test-Path $script:LabStateDir)) { New-Item -ItemType Directory $script:LabStateDir | Out-Null }
    @{ wslDistro = $distro } | ConvertTo-Json | Set-Content $script:LabStateFile -Encoding ascii

    $wslRoot = (wsl.exe -d $distro -e wslpath -a ($script:LabRoot -replace '\\', '/') 2>$null | Select-Object -First 1).Trim()
    $script:LabDockerTarget = @{ Mode = 'wsl'; Distro = $distro; Root = $wslRoot }
    return $script:LabDockerTarget
}

# Executa "docker <args>" no alvo correto, a partir da raiz do projeto.
# Função simples (sem param) para que argumentos como -d/-v cheguem intactos em $args.
function Invoke-LabDocker {
    $dockerArgs = @($args)
    $t = Get-LabDockerTarget
    Push-Location $script:LabRoot
    # PS 5.1: stderr de executáveis nativos vira ErrorRecord; com 'Stop' isso abortaria.
    $ErrorActionPreference = 'Continue'
    try {
        if ($t.Mode -eq 'native') {
            & docker @dockerArgs
        } else {
            # Repassa variáveis de override do laboratório para dentro do WSL
            $env:WSLENV = (@('LAB_SKIN/u', 'LAB_DEVEL_MODE/u') + @(($env:WSLENV -split ':') | Where-Object { $_ })) -join ':'
            # A mensagem "Failed to start the systemd user session" do wsl.exe é inofensiva.
            & wsl.exe -d $t.Distro --cd $t.Root -e docker @dockerArgs 2>&1 |
                Where-Object { "$_" -notmatch 'systemd user session' } |
                ForEach-Object { "$_" }
        }
        if ($LASTEXITCODE -ne 0) { throw "docker $($dockerArgs -join ' ') falhou (exit $LASTEXITCODE)" }
    } finally {
        Pop-Location
    }
}

function Invoke-LabCompose {
    $composeArgs = @('compose') + @($args)
    Invoke-LabDocker @composeArgs
}

# Caminho do projeto visto pelo Docker (para bind mounts em "docker run").
function Get-LabHostPath([string]$Relative) {
    $t = Get-LabDockerTarget
    if ($t.Mode -eq 'native') { return (Join-Path $script:LabRoot $Relative) }
    return ($t.Root.TrimEnd('/') + '/' + ($Relative -replace '\\', '/'))
}

function Initialize-LabEnv {
    $envFile = Join-Path $script:LabRoot '.env'
    if (-not (Test-Path $envFile)) {
        Copy-Item (Join-Path $script:LabRoot '.env.example') $envFile
        Write-LabOk '.env criado a partir de .env.example (valores demonstrativos)'
    }
}

function Get-LabEnvValue([string]$Name, [string]$Default = '') {
    $envFile = Join-Path $script:LabRoot '.env'
    if (Test-Path $envFile) {
        foreach ($line in Get-Content $envFile) {
            if ($line -match "^\s*$Name\s*=\s*(.*)\s*$") { return $Matches[1] }
        }
    }
    return $Default
}

function Get-LabUrl { "http://localhost:$(Get-LabEnvValue 'LAB_HTTP_PORT' '8080')" }

function Wait-LabHttp([int]$TimeoutSeconds = 180) {
    $url = Get-LabUrl
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -Uri "$url/" -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -eq 200 -and $r.Content -match 'rcmloginuser') { return $true }
        } catch { }
        Start-Sleep -Seconds 3
    }
    return $false
}

function Test-LabNode {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js nao encontrado (necessario para compilar LESS e rodar Playwright).' }
    if (-not (Test-Path (Join-Path $script:LabRoot 'node_modules\less'))) {
        Write-LabStep 'Instalando dependencias npm (less, playwright)'
        Push-Location $script:LabRoot
        try { npm install --no-fund --no-audit; if ($LASTEXITCODE -ne 0) { throw 'npm install falhou' } } finally { Pop-Location }
    }
}
