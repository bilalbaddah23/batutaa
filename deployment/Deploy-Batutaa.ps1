& {
  $ErrorActionPreference = "Stop"
  Import-Module WebAdministration
  $root = "C:\Sites\BusinessWebsites"
  $names = "batutaa"
  $res = [ordered]@{}

  foreach ($s in $names) {
    $h = "$s.duckdns.org"; $dir = Join-Path $root $s
    Write-Host "===== $s =====" -ForegroundColor Cyan
    try {
      $name = (Get-Content "$dir\deployment\site.json" -Raw | ConvertFrom-Json).iisName
      & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$dir\deployment\Install-IIS.ps1" -HostName $h | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Install-IIS.ps1 failed (exit $LASTEXITCODE)" }

      & icacls.exe "$dir\publish" /grant "IIS AppPool\${name}:(OI)(CI)(RX)" /T /C /Q | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Failed to grant publish permissions" }
      New-Item -ItemType Directory -Path "$dir\publish\App_Data" -Force | Out-Null
      & icacls.exe "$dir\publish\App_Data" /grant "IIS AppPool\${name}:(OI)(CI)(M)" /T /C /Q | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Failed to grant App_Data permissions" }

      Restart-WebAppPool -Name $name
      Start-Sleep -Seconds 2
      $r = Invoke-WebRequest "https://$h/health" -UseBasicParsing -TimeoutSec 30
      if ($r.StatusCode -ne 200 -or $r.Content.Trim() -ne "batutaa OK") { throw "Unexpected health response" }
      $res[$h] = "$($r.StatusCode) OK"
    } catch {
      $failure = $_.Exception.Message
      $ev = Get-EventLog -LogName Application -Newest 30 -ErrorAction SilentlyContinue |
        Where-Object { $_.Source -like "*IIS*" -and $_.Message -like "*$s*" } |
        Select-Object -First 1
      $res[$h] = "FAILED - $failure"
      if ($ev) { $res[$h] += " | " + (($ev.Message -split "`n" | Select-Object -First 3) -join " ") }
    }
  }

  Write-Host "===== RESULT =====" -ForegroundColor Cyan
  foreach ($k in $res.Keys) {
    $v = $res[$k]; $c = if ($v -eq "200 OK") {"Green"} else {"Red"}
    Write-Host "$k : $v" -ForegroundColor $c
  }
  if ($res.Values -like "FAILED*") { throw "Batutaa deployment failed. See the result above." }
}
