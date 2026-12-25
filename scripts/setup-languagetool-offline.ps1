<#
.SYNOPSIS
  Optional Offline LanguageTool Local Server Setup for ITL XML Studio (Windows x64)

.DESCRIPTION
  Downloads and configures an optional, separately installed LanguageTool HTTP server
  bound STRICTLY to localhost (127.0.0.1:8081) for offline grammar/spelling checking.
  NOT required for core authoring, XML validation, or publishing.
  No document content is transmitted externally.

  License: LanguageTool is licensed under GNU LGPL-2.1 (separate optional package;
  not bundled inside the ITL XML Studio core installer).
  Prerequisite: Java 17+ JRE installed locally (e.g. Eclipse Temurin 17).
#>
param(
  [string]$Version = "6.5",
  [string]$InstallDir = "$env:LOCALAPPDATA\ITL-XML-Studio\languagetool",
  [string]$ExpectedSha256 = ""
)

$ErrorActionPreference = "Stop"
$url = "https://languagetool.org/download/LanguageTool-$Version.zip"
$zipPath = Join-Path $InstallDir "LanguageTool-$Version.zip"

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Write-Host "Checking Java runtime..."
$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) {
  throw "Java 17+ is required for optional LanguageTool. Install Eclipse Temurin JRE 17 and re-run."
}

Write-Host "Downloading LanguageTool $Version from official source: $url"
Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing

$actualHash = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLower()
Write-Host "Downloaded SHA-256: $actualHash"
if ($ExpectedSha256 -and ($actualHash -ne $ExpectedSha256.ToLower())) {
  Remove-Item $zipPath -Force
  throw "SHA-256 verification FAILED! Expected $ExpectedSha256, got $actualHash"
}

Write-Host "Extracting to $InstallDir ..."
Expand-Archive -Path $zipPath -DestinationPath $InstallDir -Force
$serverDir = Join-Path $InstallDir "LanguageTool-$Version"

$startScript = @"
@echo off
echo Starting offline LanguageTool strictly on http://127.0.0.1:8081 ...
java -cp "$serverDir\languagetool-server.jar" org.languagetool.server.HTTPServer --port 8081 --allow-origin "*" --config ""
"@
Set-Content -Path (Join-Path $InstallDir "start-languagetool.cmd") -Value $startScript -Encoding ascii

Write-Host "Optional offline LanguageTool installed at: $serverDir"
Write-Host "Start script: $(Join-Path $InstallDir 'start-languagetool.cmd')"
Write-Host "In ITL XML Studio Settings -> Grammar Checker, set URL to http://127.0.0.1:8081"
