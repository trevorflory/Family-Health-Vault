#Requires -RunAsAdministrator
<#
  Forward Windows :43127 → current WSL2 eth0 IP so phone/laptop hitting
  http://<Wi-Fi-IP>:43127 reach Metro running inside WSL.
#>
$ErrorActionPreference = 'Stop'
$port = 43127
$wslIp = (wsl -e bash -lc "hostname -I | awk '{print \$1}'").Trim()
if (-not $wslIp) { throw 'Could not read WSL IP (is WSL running?)' }

netsh interface portproxy delete v4tov4 listenport=$port listenaddress=0.0.0.0 2>$null | Out-Null
netsh interface portproxy add v4tov4 listenport=$port listenaddress=0.0.0.0 connectport=$port connectaddress=$wslIp | Out-Null

$wifi = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi' -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "portproxy 0.0.0.0:$port -> ${wslIp}:$port"
if ($wifi) {
  Write-Host "Laptop/phone: http://${wifi}:$port/qa-links"
  Write-Host "Expo Go:      exp://${wifi}:$port"
}
Write-Host 'Ensure firewall: scripts/open-lan-firewall.ps1'
