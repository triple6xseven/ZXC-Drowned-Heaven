# Run from a trusted private network. No administrative privileges are needed.
[CmdletBinding()]
param([ValidateRange(1024,65535)][int]$Port=4173,[switch]$CheckOnly)
$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue) -or
        -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Install Node.js 24 LTS with npm, then open this script again.'
    }
    $major = [int](& node.exe -p 'process.versions.node.split(".")[0]')
    if ($major -lt 24) { throw 'Use Node.js 24 or newer.' }
    $hash=(Get-FileHash -LiteralPath package-lock.json -Algorithm SHA256).Hash
    $stamp='node_modules/.zxc-lock'
    $installed=Test-Path -LiteralPath $stamp
    if (-not $installed -or (Get-Content -LiteralPath $stamp -Raw).Trim() -ne $hash -or
        -not (Test-Path -LiteralPath 'node_modules/.bin/vite.cmd')) {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Could not install pinned packages.' }
        Set-Content -LiteralPath $stamp -Value $hash
    }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
    & npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Asset checks failed.' }
    Write-Host 'Connect iPhone and PC to the same trusted Wi-Fi, then open in Safari'
    $addresses = [Net.Dns]::GetHostAddresses([Net.Dns]::GetHostName()) |
        Where-Object { $_.AddressFamily -eq 'InterNetwork' -and $_.IPAddressToString -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' }
    foreach ($ip in $addresses) {
        Write-Host "    http://$($ip.IPAddressToString):$Port/ZXC-Drowned-Heaven/" -ForegroundColor Cyan
    }
    Write-Host 'If blocked, check Wi-Fi client isolation and Windows Firewall for Node on private networks.'
    Write-Host 'No firewall rules have been changed. Use the public HTTPS address for offline installation and motion access.'
    if (-not $CheckOnly) {
        & npm.cmd run preview -- --host 0.0.0.0 --port $Port --strictPort
    }
} finally {
    Pop-Location
}
