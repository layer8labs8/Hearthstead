# Builds preview.html and docs/assets/*.svg from TestPrintPreview on Windows.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

# Needs gno on PATH (or $env:GNO), and GNOROOT set if gno cannot find its standard library.
$gnoBin = if ($env:GNO) { $env:GNO } else { "gno" }

$ErrorActionPreference = "Continue"
$out = & $gnoBin test -v -run '^TestPrintPreview$' ./r/hearthstead 2>&1
if ($LASTEXITCODE -ne 0) { throw "gno test failed with exit code $LASTEXITCODE" }
$ErrorActionPreference = "Stop"
$lines = $out | Where-Object { $_ -match '^PREVIEW\|' }
if (-not $lines) { throw "No PREVIEW lines produced by TestPrintPreview" }
$lines | Set-Content -Encoding UTF8 .\tools\.preview.txt

New-Item -ItemType Directory -Force -Path .\docs\assets | Out-Null
$names = @('era1-hamlet.svg', 'era2-autumn.svg', 'era3-night-fireflies.svg', 'era4-city-festival.svg', 'world-minimap.svg', 'wardrobe-showcase.svg')

$sb = New-Object System.Text.StringBuilder
[void]$sb.Append('<!doctype html><meta charset="utf-8"><title>Hearthstead preview</title><body style="background:#14171c;color:#eee;font-family:system-ui,sans-serif;margin:24px"><h1>Hearthstead - Live Pure-Gno Animated SVG Showcase</h1>')

for ($i = 0; $i -lt $lines.Count; $i++) {
  $p = $lines[$i] -split '\|', 3
  $title = $p[1]
  $svg = $p[2]
  if ($i -lt $names.Count) {
    [IO.File]::WriteAllText((Join-Path (Get-Location) ("docs\assets\" + $names[$i])), $svg, [Text.Encoding]::UTF8)
  }
  $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($svg))
  Write-Output ("{0}: {1} bytes" -f $title, $svg.Length)
  [void]$sb.Append("<div style='margin-bottom:28px'><h3>$title <small style='color:#9aa5b1'>($($svg.Length) bytes)</small></h3><img style='border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5)' src='data:image/svg+xml;base64,$b64'></div>")
}

[void]$sb.Append('</body>')
[IO.File]::WriteAllText((Join-Path (Get-Location) 'preview.html'), $sb.ToString(), [Text.Encoding]::UTF8)
Write-Output ("Wrote preview.html and docs/assets/*.svg ({0} images)" -f $lines.Count)
