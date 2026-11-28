# Recreates the simple Peace Call icon on Windows using built-in drawing APIs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$peaceCallIconPath = Join-Path $PSScriptRoot '..\App\Assets.xcassets\AppIcon.appiconset\AppIcon.png'
$peaceCallBitmap = [System.Drawing.Bitmap]::new(1024, 1024, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$peaceCallGraphics = [System.Drawing.Graphics]::FromImage($peaceCallBitmap)
$peaceCallBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(246, 251, 247))
$peaceCallFont = [System.Drawing.Font]::new('Segoe UI', 460, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$peaceCallFormat = [System.Drawing.StringFormat]::new()
try {
    $peaceCallGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $peaceCallGraphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $peaceCallGraphics.Clear([System.Drawing.Color]::FromArgb(23, 107, 82))
    $peaceCallFormat.Alignment = [System.Drawing.StringAlignment]::Center
    $peaceCallFormat.LineAlignment = [System.Drawing.StringAlignment]::Center
    $peaceCallGraphics.DrawString('P', $peaceCallFont, $peaceCallBrush, [System.Drawing.RectangleF]::new(0, -30, 1024, 1024), $peaceCallFormat)
    $peaceCallBitmap.Save($peaceCallIconPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    $peaceCallFormat.Dispose(); $peaceCallFont.Dispose(); $peaceCallBrush.Dispose()
    $peaceCallGraphics.Dispose(); $peaceCallBitmap.Dispose()
}
Write-Output 'Created opaque 1024px TestFlight app icon.'
