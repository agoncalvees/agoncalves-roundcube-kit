<#
.SYNOPSIS
    Popula as caixas fictícias (admin, comercial, suporte @triade.test).
.PARAMETER Reset
    Apaga todas as mensagens e pastas extras e popula novamente.
.PARAMETER Check
    Apenas mostra a contagem de mensagens por pasta.
#>
param([switch]$Reset, [switch]$Check)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

Initialize-LabEnv
$args2 = @()
if ($Reset) { $args2 += '--reset' }
if ($Check) { $args2 += '--check' }
Write-LabStep 'Executando lab/seed/seed.py na rede interna do laboratório'
$composeArgs = @('--profile', 'tools', 'run', '--rm', 'seeder') + $args2
Invoke-LabCompose @composeArgs
