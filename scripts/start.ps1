<#
.SYNOPSIS
    Inicia o laboratório TRIADE Webmail (Roundcube + MariaDB + GreenMail).
.DESCRIPTION
    Cria .env (valores demonstrativos) se necessário, compila a skin se ainda
    não houver CSS, sobe os containers, aguarda o Roundcube e popula as caixas
    fictícias quando estiverem vazias (o GreenMail guarda e-mails em memória).
.PARAMETER Skin
    Skin padrão: triade, triade_gobpb, triade_tern ou triade_danaus.
.PARAMETER NoSeed
    Não popula as caixas automaticamente.
#>
param(
    [ValidateSet('triade', 'triade_gobpb', 'triade_tern', 'triade_danaus', 'elastic')]
    [string]$Skin,
    [switch]$NoSeed
)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

Initialize-LabEnv
if ($Skin) { $env:LAB_SKIN = $Skin }

if (-not (Test-Path (Join-Path $LabRoot 'roundcube\skins\triade\styles\styles.min.css'))) {
    & (Join-Path $PSScriptRoot 'build.ps1')
}

$t = Get-LabDockerTarget
Write-LabStep "Docker: $($t.Mode)$(if ($t.Distro) { " (WSL: $($t.Distro))" })"

Write-LabStep 'Subindo containers'
Invoke-LabCompose up -d --remove-orphans

Write-LabStep 'Aguardando o Roundcube responder'
if (-not (Wait-LabHttp 240)) {
    Invoke-LabCompose logs --tail 60 roundcube
    throw "Roundcube não respondeu em $(Get-LabUrl)"
}
Write-LabOk "Roundcube disponível em $(Get-LabUrl)"

if (-not $NoSeed) {
    Write-LabStep 'Verificando caixas fictícias'
    Invoke-LabCompose --profile tools run --rm seeder
}

Write-Host ''
Write-Host "  URL:        $(Get-LabUrl)" -ForegroundColor White
Write-Host "  Contas:     admin@triade.test / $(Get-LabEnvValue LAB_PASS_ADMIN)"
Write-Host "              comercial@triade.test / $(Get-LabEnvValue LAB_PASS_COMERCIAL)"
Write-Host "              suporte@triade.test / $(Get-LabEnvValue LAB_PASS_SUPORTE)"
Write-Host '  (credenciais exclusivamente demonstrativas)'
