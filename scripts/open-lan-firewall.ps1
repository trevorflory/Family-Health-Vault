#Requires -RunAsAdministrator
<#
  Open Windows Firewall for Family Health Vault LAN review.
  Right-click → Run with PowerShell (Admin), or:
    powershell -ExecutionPolicy Bypass -File scripts\open-lan-firewall.ps1
#>
$ErrorActionPreference = 'Stop'
foreach ($port in @(43127, 8081)) {
  $name = "FamilyHealthVault Expo $port"
  $existing = Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue
  if ($existing) {
    Write-Host "OK (exists): $name"
    continue
  }
  New-NetFirewallRule `
    -DisplayName $name `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalPort $port `
    -Profile Private |
    Out-Null
  Write-Host "Created: $name (TCP $port inbound, Private)"
}
Write-Host ''
Write-Host 'Done. Keep Private network profile on Wi-Fi.'
Write-Host 'Dev machine URL base: http://<this-pc-wifi-ip>:43127'
