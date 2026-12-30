# 天幕 SKYVEIL 构建脚本
# 用法（必须 pwsh 7，否则中文路径乱码）：pwsh -NoProfile -File build.ps1
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$root = Split-Path $src -Parent
$appDir = $root
$assets = Join-Path $appDir 'app\assets'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

# ---------- 1. 前端资源 ----------
if (Test-Path (Join-Path $appDir 'app')) { Remove-Item (Join-Path $appDir 'app') -Recurse -Force }
New-Item -ItemType Directory -Force -Path $assets | Out-Null
Copy-Item "$src\src\index.html" (Join-Path $appDir 'app\index.html') -Force
Copy-Item "$src\src\assets\app.js" $assets -Force
Copy-Item "$src\src\assets\fx.js" $assets -Force
Copy-Item "$src\src\assets\style.css" $assets -Force
Copy-Item "$src\src\assets\color-picker.js" $assets -Force
Copy-Item "$src\src\assets\palettes.js" $assets -Force
Copy-Item "$src\desktop\icon.png" "$appDir\app\assets\icon.png" -Force

# ---------- 2. 运行时 ----------
Copy-Item "$src\desktop\lib\Microsoft.Web.WebView2.Core.dll" $appDir -Force
Copy-Item "$src\desktop\lib\Microsoft.Web.WebView2.WinForms.dll" $appDir -Force
Copy-Item "$src\desktop\lib\WebView2Loader.dll" $appDir -Force
Copy-Item "$src\desktop\icon.ico" $appDir -Force
Copy-Item "$src\desktop\icon.png" $appDir -Force

# ---------- 3. 编译宿主 ----------
Push-Location (Join-Path $src 'desktop')
& $csc /nologo /target:winexe /platform:x64 /optimize+ `
  /out:"$appDir\天幕天气.exe" /win32manifest:"app.manifest" /win32icon:"icon.ico" `
  /r:"lib\Microsoft.Web.WebView2.Core.dll" /r:"lib\Microsoft.Web.WebView2.WinForms.dll" `
  /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll `
  /r:System.Net.Http.dll Host.cs AssemblyInfo.cs
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "编译失败，退出码 $code" }

Write-Host "构建完成：$appDir"
Get-ChildItem $appDir -Recurse -File | Select-Object FullName, Length | Format-Table -AutoSize
