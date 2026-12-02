<#
.SYNOPSIS
    Popula as caixas fictícias (admin, comercial, suporte @triade.test).
.PARAMETER Reset
    Apaga todas as mensagens e pastas extras e popula novamente.
.PARAMETER Check
    Apenas mostra a contagem de mensagens por pasta.
.PARAMETER Limites
    (Re)cria a conta de pior caso aleksandra.wisniewska-kowalczyk@triade.test
    (nomes longos, RTL, CJK, emoji, 1.284 mensagens, pastas em 5 níveis). Leva ~2 min.
#>
param([switch]$Reset, [switch]$Check, [switch]$Limites)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

Initialize-LabEnv
$args2 = @()
if ($Reset) { $args2 += '--reset' }
if ($Check) { $args2 += '--check' }
if ($Limites) { $args2 = @('--limites') }
Write-LabStep 'Executando lab/seed/seed.py na rede interna do laboratório'
$composeArgs = @('--profile', 'tools', 'run', '--rm', 'seeder') + $args2
Invoke-LabCompose @composeArgs
