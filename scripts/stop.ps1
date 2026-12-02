<#
.SYNOPSIS
    Para o laboratório TRIADE Webmail.
.PARAMETER Down
    Remove os containers e a rede (o volume do banco é mantido).
.PARAMETER Purge
    Remove containers E o volume do banco (preferências/contatos do Roundcube).
#>
param([switch]$Down, [switch]$Purge)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

if ($Purge) {
    Write-LabStep 'Removendo containers, rede e volume do banco (dados do laboratório)'
    Invoke-LabCompose --profile tools down -v --remove-orphans
} elseif ($Down) {
    Write-LabStep 'Removendo containers e rede (volume do banco mantido)'
    Invoke-LabCompose --profile tools down --remove-orphans
} else {
    Write-LabStep 'Parando containers'
    Invoke-LabCompose stop
}
Write-LabOk 'Laboratório parado. Observação: o GreenMail guarda e-mails em memória; start.ps1 recria as caixas.'
