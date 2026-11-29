param([string]$Version = "0.5.0")
# Compile le lanceur et y colle le setup Inno -> Build\DeepSweep-v<ver>.exe
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot; $build = Join-Path $here "..\..\Build"
$inner = Join-Path $build "DeepSweep-Setup-inner-v$Version.exe"
$src = (Get-Content "$here\Launcher.cs" -Raw).Replace("__VER__", $Version)
Set-Content "$env:TEMP\DSLauncher.cs" $src -Encoding UTF8
$stub = "$env:TEMP\DSLauncher.exe"
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize "/win32icon:$here\..\DeepSweep.ico" "/out:$stub" /r:System.Windows.Forms.dll "$env:TEMP\DSLauncher.cs"
if ($LASTEXITCODE) { throw "csc" }
$out = Join-Path $build "DeepSweep-v$Version.exe"
$fo = [IO.File]::Create($out)
foreach ($p in @($stub, $inner)) { $fi = [IO.File]::OpenRead($p); $fi.CopyTo($fo); $fi.Close() }
$len = (Get-Item $inner).Length
$fo.Write([BitConverter]::GetBytes([long]$len), 0, 8); $fo.Close()
Write-Host "OK $out"
