#Requires -Version 5.1
#Requires -RunAsAdministrator
[CmdletBinding()]
param(
    [ValidateSet('batutaa.duckdns.org')]
    [string]$HostName = 'batutaa.duckdns.org',
    [ValidatePattern('^[0-9a-fA-F]{40}$')]
    [string]$CertificateThumbprint
)

$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
$config = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'site.json') -Raw | ConvertFrom-Json
$name = $config.iisName
if ($name -ne 'batutaa' -or $HostName -ne $config.hostName) { throw 'Unexpected site configuration.' }
$publish = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\publish')).Path
foreach ($file in 'index.html','style.css','app.js','assets\duck.svg','web.config') {
    if (-not (Test-Path -LiteralPath (Join-Path $publish $file) -PathType Leaf)) {
        throw "Missing file in publish directory: $file"
    }
}

Write-Host "===== $HostName =====" -ForegroundColor Cyan
$sites = @(Get-Website)
$existing = $sites | Where-Object { $_.name -eq $name }
foreach ($site in $sites) {
    if ($site.name -eq $name) { continue }
    foreach ($binding in $site.bindings.Collection) {
        if ($binding.bindingInformation -match (':(80|443):' + [regex]::Escape($HostName) + '$')) {
            throw "Host already assigned to $($site.name). No changes made."
        }
    }
}
if ($existing) {
    $oldPath = [Environment]::ExpandEnvironmentVariables($existing.physicalPath).TrimEnd('\')
    if ($oldPath -ne $publish -or $existing.applicationPool -ne $name) {
        throw "The existing $name site uses a different directory or pool. No changes made."
    }
}
$pool = "IIS:\AppPools\$name"
if (Test-Path $pool) {
    if ((Get-Item $pool).processModel.identityType -ne 'ApplicationPoolIdentity') {
        throw "The existing $name pool uses a custom identity. No changes made."
    }
}
$https = $existing.bindings.Collection | Where-Object {
    $_.protocol -eq 'https' -and $_.bindingInformation.EndsWith(":443:$HostName", [StringComparison]::OrdinalIgnoreCase)
}
$cert = $null
if (-not $https) {
    $cert = Get-ChildItem Cert:\LocalMachine\My -SSLServerAuthentication |
        Where-Object {
            $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) -and $_.NotBefore -lt (Get-Date) -and
            ($_.DnsNameList.Unicode -contains $HostName) -and
            (-not $CertificateThumbprint -or $_.Thumbprint -eq $CertificateThumbprint)
        } | Sort-Object NotAfter -Descending | Select-Object -First 1
    if ($CertificateThumbprint -and -not $cert) {
        throw "No valid matching server certificate for $HostName in LocalMachine\My."
    }
}

if (-not (Test-Path $pool)) {
    New-WebAppPool -Name $name | Out-Null
    Set-ItemProperty $pool -Name managedRuntimeVersion -Value ''
    Set-ItemProperty $pool -Name processModel.identityType -Value 'ApplicationPoolIdentity'
}
# Static content needs read and execute access only.
foreach ($principal in "IIS AppPool\$name",'IUSR') {
    & icacls.exe $publish /grant ($principal + ':(OI)(CI)(RX)') /T /Q | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not set permissions for $principal." }
}

if (-not $existing) {
    New-Website -Name $name -PhysicalPath $publish -ApplicationPool $name -Port 80 -HostHeader $HostName | Out-Null
}
if (-not $https -and $cert) {
    New-WebBinding -Name $name -Protocol https -Port 443 -IPAddress '*' -HostHeader $HostName -SslFlags 1
    $https = Get-WebBinding -Name $name -Protocol https -Port 443 -HostHeader $HostName
    try {
        $https.AddSslCertificate($cert.Thumbprint, 'My')
    } catch {
        Remove-WebBinding -Name $name -Protocol https -Port 443 -IPAddress '*' -HostHeader $HostName
        throw
    }
}
if ((Get-WebAppPoolState -Name $name).Value -ne 'Started') { Start-WebAppPool -Name $name }
if ((Get-WebsiteState -Name $name).Value -ne 'Started') { Start-Website -Name $name }
Start-Sleep -Seconds 2

$base = "http://$HostName"
if ($https) {
    $base = "https://$HostName"
} else {
    Write-Warning "HTTP only. Install a certificate for $HostName in LocalMachine\My and rerun to enable HTTPS."
}
Write-Host '===== RESULT =====' -ForegroundColor Cyan
try {
    $home = Invoke-WebRequest "$base/" -UseBasicParsing -TimeoutSec 30
    if ($home.StatusCode -ne 200 -or $home.Content -notmatch 'drese mih ya doctor') {
        throw 'Unexpected homepage. Verify the IIS binding.'
    }
    foreach ($asset in 'app.js','style.css','assets/duck.svg') {
        $check = Invoke-WebRequest "$base/$asset" -UseBasicParsing -TimeoutSec 15 -Method Head
        if ($check.StatusCode -ne 200) { throw "Missing $asset" }
    }
    Write-Host "$base - 200 OK" -ForegroundColor Green
} catch {
    Write-Host "$base - FAILED - $($_.Exception.Message)" -ForegroundColor Red
    throw 'Check the IIS binding, DNS, certificate and whether the server can reach its own public hostname.'
}
