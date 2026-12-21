# Generira icons/icon-192.png i icons/icon-512.png (crveni stickman na crnom).  Pokretanje: powershell -File tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force "$root\icons" | Out-Null

foreach ($size in 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::FromArgb(255, 5, 5, 5))
  $s = $size / 100.0

  # crveni sjaj
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddEllipse(10 * $s, 10 * $s, 80 * $s, 80 * $s)
  $glow = New-Object System.Drawing.Drawing2D.PathGradientBrush $path
  $glow.CenterColor = [System.Drawing.Color]::FromArgb(150, 255, 45, 61)
  $glow.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 255, 45, 61))
  $g.FillEllipse($glow, 10 * $s, 10 * $s, 80 * $s, 80 * $s)

  # stickman koji drži šipku iznad glave (unutar sigurne zone za maskable ikonu)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), (5 * $s)
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
  $lines = @(
    @(50, 44, 50, 64),  # tijelo
    @(50, 46, 38, 40), @(38, 40, 34, 30),  # lijeva ruka
    @(50, 46, 62, 40), @(62, 40, 66, 30),  # desna ruka
    @(50, 64, 42, 74), @(42, 74, 40, 82),  # lijeva noga
    @(50, 64, 58, 74), @(58, 74, 60, 82)   # desna noga
  )
  foreach ($l in $lines) { $g.DrawLine($pen, $l[0] * $s, $l[1] * $s, $l[2] * $s, $l[3] * $s) }
  $g.FillEllipse([System.Drawing.Brushes]::White, 44.5 * $s, 32 * $s, 11 * $s, 11 * $s)

  $red = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 45, 61))
  $g.FillRectangle($red, 24 * $s, 28.5 * $s, 52 * $s, 3 * $s)          # šipka
  $g.FillRectangle($red, 20 * $s, 22 * $s, 5 * $s, 16 * $s)            # utezi
  $g.FillRectangle($red, 75 * $s, 22 * $s, 5 * $s, 16 * $s)

  $bmp.Save("$root\icons\icon-$size.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
"ok"
