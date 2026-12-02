<#
.SYNOPSIS
    Compila as folhas LESS das skins TRIADE (styles/embed/print -> *.min.css).
.DESCRIPTION
    Extrai (uma vez) uma cópia somente-leitura do Elastic da imagem oficial do
    Roundcube para .cache/upstream e compila com Node.js (less + clean-css).
    O resultado é gravado em roundcube/skins/<skin>/styles e aparece no
    navegador imediatamente (bind mount), sem reiniciar containers.
.PARAMETER Skin
    Compila somente as skins informadas (padrão: todas).
.PARAMETER Watch
    Recompila automaticamente ao salvar arquivos .less.
.PARAMETER RefreshUpstream
    Extrai novamente o Elastic da imagem (após trocar a versão do Roundcube).
#>
param(
    [string[]]$Skin = @(),
    [switch]$Watch,
    [switch]$RefreshUpstream
)
. (Join-Path $PSScriptRoot 'lib\Lab.ps1')

Test-LabNode

$upstream = Join-Path $LabRoot '.cache\upstream\skins\elastic\styles\styles.less'
if ($RefreshUpstream -or -not (Test-Path $upstream)) {
    Write-LabStep "Extraindo Elastic de $RoundcubeImage para .cache/upstream"
    New-Item -ItemType Directory -Force (Join-Path $LabRoot '.cache\upstream') | Out-Null
    $out = Get-LabHostPath '.cache/upstream'
    Invoke-LabDocker run --rm -v "${out}:/out" --entrypoint sh $RoundcubeImage -c `
        'rm -rf /out/skins/elastic && mkdir -p /out/skins && cp -r /usr/src/roundcubemail/skins/elastic /out/skins/ && cp /usr/src/roundcubemail/LICENSE /out/ROUNDCUBE-LICENSE'
    Write-LabOk 'Elastic upstream disponível'
}

function Invoke-Build {
    Push-Location $LabRoot
    try {
        & node tools/build-skins.mjs @Skin | Out-Host
        return $LASTEXITCODE
    } finally { Pop-Location }
}

Write-LabStep 'Compilando skins'
$code = Invoke-Build
if (-not $Watch) {
    if ($code -ne 0) { throw 'Falha na compilação LESS' }
    Write-LabOk 'Compilação concluída. Recarregue o navegador (Ctrl+F5 se necessário).'
    return
}

Write-LabStep 'Modo watch: salvando um .less recompila (Ctrl+C para sair)'
$skinsDir = Join-Path $LabRoot 'roundcube\skins'
function Get-Stamp { (Get-ChildItem $skinsDir -Recurse -Filter *.less | Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum }
$last = Get-Stamp
while ($true) {
    Start-Sleep -Milliseconds 700
    $now = Get-Stamp
    if ($now -ne $last) {
        $last = $now
        Write-Host "$(Get-Date -Format HH:mm:ss) alteração detectada"
        $null = Invoke-Build
    }
}
