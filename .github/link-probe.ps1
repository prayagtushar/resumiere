# How long a link to an app may be when a browser on Windows opens it. A stand-in app writes down what it was given.
$ErrorActionPreference = "Continue"
$dir = "$PWD\probe"; New-Item -ItemType Directory -Force $dir | Out-Null
Set-Content "$dir\got.ps1" 'param($link) Add-Content -Path "$PSScriptRoot\got.txt" -Value $link.Length'
$cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$dir\got.ps1`" `"%1`""
New-Item -Path "HKCU:\Software\Classes\rbprobe\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\rbprobe" -Name "(default)" -Value "URL:probe"
Set-ItemProperty -Path "HKCU:\Software\Classes\rbprobe" -Name "URL Protocol" -Value ""
Set-ItemProperty -Path "HKCU:\Software\Classes\rbprobe\shell\open\command" -Name "(default)" -Value $cmd
# Both browsers open such links from this page without asking.
$allow = '[{"protocol":"rbprobe","allowed_origins":["*"]}]'
foreach ($key in "HKLM:\SOFTWARE\Policies\Google\Chrome", "HKLM:\SOFTWARE\Policies\Microsoft\Edge") {
  New-Item -Path $key -Force | Out-Null
  Set-ItemProperty -Path $key -Name "AutoLaunchProtocolsFromOrigins" -Value $allow
}
$server = Start-Process python -ArgumentList "-m", "http.server", "8765", "--directory", $dir -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 2
$browsers = @{ chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"; edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" }
foreach ($name in $browsers.Keys) {
  foreach ($n in 1000, 1900, 2100, 5000, 20000, 31000, 100000) {
    Remove-Item "$dir\got.txt" -ErrorAction SilentlyContinue
    Set-Content "$dir\p.html" "<!doctype html><title>p</title><script>location.href='rbprobe://job?page='+'a'.repeat($n)</script>"
    $b = Start-Process $browsers[$name] -ArgumentList "--no-first-run", "--no-default-browser-check", "--user-data-dir=$dir\$name$n", "http://localhost:8765/p.html" -PassThru
    Start-Sleep -Seconds 9
    $got = if (Test-Path "$dir\got.txt") { (Get-Content "$dir\got.txt") -join "," } else { "nothing" }
    Write-Host "[probe] $name, a link of about $n signs: the app got $got"
    Get-Process chrome, msedge -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
}
# And straight from Windows, as a control.
Remove-Item "$dir\got.txt" -ErrorAction SilentlyContinue
Start-Process ("rbprobe://job?page=" + ("a" * 5000)); Start-Sleep -Seconds 4
Write-Host "[probe] Windows itself, 5000 signs: the app got $(if (Test-Path "$dir\got.txt") { Get-Content "$dir\got.txt" } else { 'nothing' })"
Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
