# The installed app, used as someone on a PC would: installed, opened, sent a link from the browser, moved, closed,
# opened again, and given a second file while it runs. What it finds is printed; pictures go to window*.png.
$ErrorActionPreference = "Continue"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int t, bool repaint);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
"@
$failed = 0
function Say($ok, $what) { if ($ok) { Write-Host "[pc] ok: $what" } else { Write-Host "[pc] FAILED: $what"; $script:failed++ } }
function Picture($name) {
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $picture = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
  [System.Drawing.Graphics]::FromImage($picture).CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
  $picture.Save("$PWD\$name")
}
function Copies { @(Get-Process resumiere -ErrorAction SilentlyContinue) }
function Window { (Copies | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).MainWindowHandle }
function Place { $r = New-Object Win+RECT; [void][Win]::GetWindowRect((Window), [ref]$r); "$($r.Left),$($r.Top) $($r.Right - $r.Left)x$($r.Bottom - $r.Top)" }

# 1. The installer, run without questions, for this user only.
$setup = Get-ChildItem "src-tauri\target\release\bundle\nsis\*.exe" | Select-Object -First 1
Start-Process -FilePath $setup.FullName -ArgumentList "/S" -Wait
$exe = Get-ChildItem -Path $env:LOCALAPPDATA -Filter resumiere.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
Say ($null -ne $exe) "installed at $($exe.FullName)"
if ($null -eq $exe) { exit 1 }
$kinds = (cmd /c "reg query HKCU\Software\Classes\.resume /s 2>nul") -join " "
Say ($kinds.Length -gt 0) "files ending in .resume belong to the app: $kinds"

# 2. Opened for the first time.
Start-Process -FilePath $exe.FullName
Start-Sleep -Seconds 25
Say ((Copies).Count -ge 1 -and (Window) -ne $null -and [Win]::IsWindowVisible((Window))) "the window is there and can be seen, at $(Place)"
Picture "window.png"
$claim = (Get-ItemProperty -Path "HKCU:\Software\Classes\resumiere\shell\open\command" -ErrorAction SilentlyContinue).'(default)'
Say ($claim -like "*resumiere.exe*%1*") "links from the browser are claimed: $claim"

# 3. A link, as the button in the browser sends it.
Start-Process "resumiere://job?v=1&link=https%3A%2F%2Fjobs.example.com%2F1&page=%3Ch1%3EProduct%20Designer%3C%2Fh1%3E%3Cp%3EHarbor%20Dental%20is%20looking%20for%20a%20product%20designer%20with%20five%20years%20of%20experience%20in%20Figma%20and%20user%20research.%3C%2Fp%3E"
Start-Sleep -Seconds 10
Say ((Copies).Count -eq 1) "a link starts no second copy (copies: $((Copies).Count))"
Picture "window3.png"

# 4. Moved, closed, opened again: it is where it was.
[void][Win]::MoveWindow((Window), 120, 90, 1000, 640, $true)
Start-Sleep -Seconds 2
$was = Place
(Copies | Where-Object { $_.MainWindowHandle -ne 0 }) | ForEach-Object { [void]$_.CloseMainWindow() }
Start-Sleep -Seconds 8
$left = (Copies).Count
Copies | Stop-Process -Force -ErrorAction SilentlyContinue
Say ($left -eq 0) "closing the window ends the app (copies left: $left)"
$kept = Get-ChildItem -Path $env:APPDATA, $env:LOCALAPPDATA -Filter window.json -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
Say ($null -ne $kept) "its place is kept: $(if ($kept) { Get-Content $kept.FullName -Raw })"
Start-Process -FilePath $exe.FullName
Start-Sleep -Seconds 20
$now = Place
Say ($now -eq $was) "it opens where it was: $was, now $now"

# 5. A second file while it runs: the copy that is open takes it.
New-Item -ItemType Directory -Force "$PWD\sample" | Out-Null
Set-Content -Path "$PWD\sample\Mira Okafor.tex" -Encoding utf8 -Value "\documentclass{article}`n\begin{document}`n\section*{Mira Okafor}`nProduct designer, Harbor Dental.`n\end{document}"
Start-Process -FilePath $exe.FullName -ArgumentList "`"$PWD\sample\Mira Okafor.tex`""
Start-Sleep -Seconds 15
Say ((Copies).Count -eq 1) "a second file starts no second copy (copies: $((Copies).Count))"
Picture "window2.png"
Copies | Stop-Process -Force -ErrorAction SilentlyContinue

# 6. Taken off the PC again: the claim on links goes with it.
$un = Get-ChildItem -Path $exe.DirectoryName -Filter uninstall.exe -ErrorAction SilentlyContinue | Select-Object -First 1
if ($un) {
  Start-Process -FilePath $un.FullName -ArgumentList "/S" -Wait
  Start-Sleep -Seconds 8
  Say (-not (Test-Path "HKCU:\Software\Classes\resumiere")) "uninstalling removes the claim on links"
  Say (-not (Test-Path $exe.FullName)) "uninstalling removes the app"
} else { Say $false "an uninstaller beside the app" }
Write-Host "[pc] failed: $failed"
exit 0
