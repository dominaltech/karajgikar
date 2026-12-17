Add-Type -AssemblyName System.Drawing
$imgPath = 'c:\Users\HP\Downloads\karajgikar jwellers\karajgikar jwellers\updated\assets\logo.png'
$outDir = 'c:\Users\HP\Downloads\karajgikar jwellers\karajgikar jwellers\updated\build'
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force }

$orig = [System.Drawing.Image]::FromFile($imgPath)

# Create 256x256 square canvas with transparent background
$squareBmp = New-Object System.Drawing.Bitmap 256, 256
$g = [System.Drawing.Graphics]::FromImage($squareBmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# Fit image inside 256x256 preserving aspect ratio
$w = $orig.Width
$h = $orig.Height
$scale = [Math]::Min(256.0 / $w, 256.0 / $h)
$newW = [int]($w * $scale)
$newH = [int]($h * $scale)
$posX = [int]((256 - $newW) / 2)
$posY = [int]((256 - $newH) / 2)

$g.DrawImage($orig, $posX, $posY, $newW, $newH)
$g.Dispose()
$orig.Dispose()

# Save icon.png
$pngPath = Join-Path $outDir 'icon.png'
$squareBmp.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)

# Also save to public/icon.png
$pubDir = 'c:\Users\HP\Downloads\karajgikar jwellers\karajgikar jwellers\updated\public'
$squareBmp.Save((Join-Path $pubDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# Convert to standard .ico
$hIcon = $squareBmp.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($hIcon)
$icoPath = Join-Path $outDir 'icon.ico'
$fs = New-Object System.IO.FileStream $icoPath, ([System.IO.FileMode]::Create)
$icon.Save($fs)
$fs.Close()
$icon.Dispose()

# Also save to public/icon.ico
Copy-Item -Path $icoPath -Destination (Join-Path $pubDir 'icon.ico') -Force

$squareBmp.Dispose()
Write-Host "Icon generated successfully at: $icoPath"

