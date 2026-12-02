<#
.SYNOPSIS
    Executa os testes do laboratório: verificações de infraestrutura/isolamento
    e testes end-to-end com Playwright (screenshots em test-results/screenshots).
.PARAMETER InfraOnly
    Executa somente as verificações de infraestrutura.
.PARAMETER Headed
    Abre o navegador visível durante os testes E2E.
#>
param([switch]$InfraOnly, [switch]$Headed)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

$failures = New-Object System.Collections.ArrayList
function Assert-Lab([bool]$Condition, [string]$Name, [string]$Detail = '') {
    if ($Condition) { Write-LabOk "$Name $Detail" } else { Write-Host "  FALHA  $Name $Detail" -ForegroundColor Red; [void]$failures.Add($Name) }
}

Write-LabStep 'Infraestrutura'
$ps = (Invoke-LabCompose ps --format '{{.Service}} {{.State}}') -join "`n"
foreach ($svc in 'db', 'mail', 'roundcube') {
    Assert-Lab ($ps -match "(?m)^$svc running") "container $svc em execução"
}

$ports = (Invoke-LabCompose port roundcube 80) -join ''
Assert-Lab ($ports.Trim() -eq "127.0.0.1:$(Get-LabEnvValue 'LAB_HTTP_PORT' '8080')") 'porta publicada só em 127.0.0.1' "($($ports.Trim()))"

$exposed = (Invoke-LabDocker ps --filter 'label=com.docker.compose.project=triade-webmail' --format '{{.Names}}={{.Ports}}') -join "`n"
Assert-Lab (-not ($exposed -match '0\.0\.0\.0:|:::')) 'nenhuma porta publicada em todas as interfaces'

$internal = (Invoke-LabDocker network inspect triade-webmail_backend --format '{{.Internal}}') -join ''
Assert-Lab ($internal.Trim() -eq 'true') 'rede backend (db/mail) é internal (sem saída para internet)'

$dbNets = (Invoke-LabDocker inspect triade-webmail-db-1 --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}') -join ''
$mailNets = (Invoke-LabDocker inspect triade-webmail-mail-1 --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}') -join ''
Assert-Lab ($dbNets.Trim() -eq 'triade-webmail_backend' -and $mailNets.Trim() -eq 'triade-webmail_backend') 'db e mail somente na rede interna' "($($dbNets.Trim()) | $($mailNets.Trim()))"

$dockerCfg = (Invoke-LabCompose exec -T roundcube cat /var/www/html/config/config.docker.inc.php) -join "`n"
$imap = if ($dockerCfg -match "imap_host'\] = '([^']*)'") { $Matches[1] } else { '?' }
$smtp = if ($dockerCfg -match "smtp_host'\] = '([^']*)'") { $Matches[1] } else { '?' }
$skinCfg = if ($dockerCfg -match "skin'\] = '([^']*)'") { $Matches[1] } else { '?' }
Assert-Lab ($imap -eq 'mail:3143' -and $smtp -eq 'mail:3025') 'IMAP/SMTP apontam somente para o GreenMail local' "(imap=$imap smtp=$smtp)"
Assert-Lab ($skinCfg -like 'triade*') 'skin padrão é TRIADE' "($skinCfg)"

# Conexões TCP abertas pelo Roundcube: apenas db:3306 / mail:3143 / mail:3025
$conns = (Invoke-LabCompose exec -T roundcube sh -c 'cat /proc/net/tcp /proc/net/tcp6 2>/dev/null') -join "`n"
$remotePorts = @()
foreach ($line in $conns -split "`n") {
    $f = ($line.Trim() -split '\s+')
    if ($f.Count -gt 3 -and $f[3] -eq '01' -and $f[2] -match ':([0-9A-F]{4})$') { $remotePorts += [Convert]::ToInt32($Matches[1], 16) }
}
$unexpected = @($remotePorts | Where-Object { $_ -notin 80, 3306, 3143, 3025 } | Where-Object { $_ -lt 32768 })
Assert-Lab ($unexpected.Count -eq 0) 'sem conexões de saída inesperadas no container roundcube' "(portas remotas: $((($remotePorts | Sort-Object -Unique) -join ',')))"

# Nenhuma referência ao servidor de produção em arquivos executáveis/configuração
$prodRefs = Get-ChildItem $LabRoot -Recurse -File -Include *.yaml, *.yml, *.php, *.json, *.less, *.js, *.mjs, *.py, *.html, .env* -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -notmatch '\\(node_modules|\.cache|\.git|test-results|dist)\\' } |
    Select-String -Pattern 'papa1|danaus\.com\.br' -List
Assert-Lab (-not $prodRefs) 'nenhuma referência ao servidor de produção em config/código' $(if ($prodRefs) { ($prodRefs | ForEach-Object { $_.Path }) -join ', ' })

# Templates sobrescritos ainda correspondem ao Elastic da imagem em uso
$upstreamFile = Join-Path $LabRoot 'roundcube\skins\triade\templates\UPSTREAM.sha256'
$expected = @(Get-Content $upstreamFile | Where-Object { $_.Trim() -and $_ -notmatch '^\s*#' })
$files = ($expected | ForEach-Object { ($_ -split '\s+')[1] }) -join ' '
$actual = (Invoke-LabCompose exec -T -w /var/www/html roundcube sh -c "sha256sum $files") -join "`n"
foreach ($line in $expected) {
    $hash, $file = $line -split '\s+'
    Assert-Lab ($actual -match $hash) "override baseado na versão atual de $file"
}

# CSS servido == CSS local (bind mount ativo, sem rebuild de containers)
$url = Get-LabUrl
$local = Join-Path $LabRoot 'roundcube\skins\triade\styles\styles.min.css'
try {
    $served = Invoke-WebRequest "$url/skins/triade/styles/styles.min.css" -UseBasicParsing
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $h1 = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($local)))
    $h2 = [BitConverter]::ToString($sha.ComputeHash($served.RawContentStream.ToArray()))
    Assert-Lab ($h1 -eq $h2) 'CSS servido idêntico ao arquivo local (bind mount)'
} catch { Assert-Lab $false 'CSS servido idêntico ao arquivo local' $_.Exception.Message }

if (-not $InfraOnly) {
    Write-LabStep 'Testes end-to-end (Playwright)'
    Test-LabNode
    # Conta de pior caso usada por tests/e2e/05-pior-caso.spec.js (só cria se faltar: ~2 min).
    Invoke-LabCompose --profile tools run --rm seeder --limites --se-vazia
    Push-Location $LabRoot
    try {
        $env:LAB_URL = $url
        $env:LAB_PASS_ADMIN = Get-LabEnvValue 'LAB_PASS_ADMIN'
        $env:LAB_PASS_COMERCIAL = Get-LabEnvValue 'LAB_PASS_COMERCIAL'
        $env:LAB_PASS_SUPORTE = Get-LabEnvValue 'LAB_PASS_SUPORTE'
        $env:LAB_PASS_LIMITES = Get-LabEnvValue 'LAB_PASS_LIMITES'
        $pwArgs = @('playwright', 'test')
        if ($Headed) { $pwArgs += '--headed' }
        & npx @pwArgs
        Assert-Lab ($LASTEXITCODE -eq 0) 'testes Playwright'
    } finally { Pop-Location }
}

Write-Host ''
if ($failures.Count) { Write-Host "$($failures.Count) verificação(ões) falharam: $($failures -join '; ')" -ForegroundColor Red; exit 1 }
Write-Host 'Todas as verificações passaram.' -ForegroundColor Green
