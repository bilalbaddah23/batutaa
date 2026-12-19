# Batutaa

Open `publish/index.html` to play. The photos, fonts and duck illustrations are bundled with the site. Sound effects start on interaction. No build, database, external assets or Node.js server are needed.

- Tap the duck for a joke or choose Surprise for a study break.
- Click a snapshot or open Photo album. Swipe, use the arrows or select a dot.
- Play Heart Catcher, Boop the Duck or Doctor Batutaa.

## Install on IIS

Use Windows PowerShell 5.1 as Administrator with IIS Static Content, Default Document and the WebAdministration module installed. For a first installation with Git, run the following on the server.

```powershell
$dir = 'C:\Sites\BusinessWebsites\batutaa'
git clone https://github.com/bilalbaddah23/batutaa.git $dir
if ($LASTEXITCODE -ne 0) { throw 'Clone failed' }
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$dir\deployment\Install-IIS.ps1" -HostName batutaa.duckdns.org
```

If you copied the files yourself, skip the clone and run only the installer command with the correct `$dir`. The `publish` and `deployment` folders should be siblings. Only `publish` is the web root. Keep the deployment scripts and Git metadata outside it.

The installer creates a dedicated site and app pool named `batutaa`, grants read and execute access, and checks the homepage and key assets. It leaves other sites alone. The static health page at `/health` returns `batutaa OK`.

### BusinessWebsites deployment block

Once the project is in `C:\Sites\BusinessWebsites\batutaa`, use [Deploy-Batutaa.ps1](deployment/Deploy-Batutaa.ps1) as the complete deployment block. Run it as Administrator in Windows PowerShell 5.1. It calls the installer, sets the standard publish and App_Data permissions, restarts the pool, then checks HTTPS at `/health`. The check requires a working HTTPS certificate and a reachable hostname. It reports HTTP-only setups as failed. The site itself stores no data in App_Data.

### Hostname and HTTPS

Point `batutaa.duckdns.org` to the IIS server and make the intended ports reachable. The script does not update DNS, change firewall rules or obtain a certificate.

The first installation creates an HTTP binding. For HTTPS, install a valid server certificate with a private key for the exact hostname in the local computer Personal store. Rerun the installer to add the [IIS HTTPS binding with SNI](https://learn.microsoft.com/en-us/powershell/module/webadministration/new-webbinding?view=windowsserver2025-ps). It selects the matching certificate with the latest expiration date, or you can specify `-CertificateThumbprint`. An existing HTTPS binding is preserved. HTTP remains enabled. Test HTTPS before sharing.

If the public hostname cannot be reached from inside the server network, verify it externally as well. The site includes no sign-in. Anyone who can reach it can view and save the photos.

## Credits

Caveat, Coiny, Fredoka and Nunito are bundled with their respective SIL Open Font Licenses under `publish/assets`. The personal photos are not covered by the font licenses.
