# build.ps1 - Build FlipFlip into a standalone .exe using electron-packager
# Usage: .\build.ps1 [-Arch x64|ia32] [-SkipProduction]

param(
    [ValidateSet("x64", "ia32")]
    [string]$Arch = "x64",

    [switch]$SkipProduction
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
Push-Location $ProjectRoot

try {
    # --- Verify prerequisites ---
    Write-Host "=== Checking prerequisites ===" -ForegroundColor Cyan

    $missingTools = @()
    if (-not (Get-Command "node" -ErrorAction SilentlyContinue)) { $missingTools += "Node.js" }
    if (-not (Get-Command "yarn" -ErrorAction SilentlyContinue)) { $missingTools += "Yarn" }

    if ($missingTools.Count -gt 0) {
        Write-Error "Missing required tools: $($missingTools -join ', '). Please install them first."
        exit 1
    }

    Write-Host "  Node.js: $(node --version)" -ForegroundColor Gray
    Write-Host "  Yarn:    $(yarn --version)" -ForegroundColor Gray

    # --- Install dependencies if node_modules is missing ---
    if (-not (Test-Path "node_modules")) {
        Write-Host "=== Installing dependencies ===" -ForegroundColor Cyan
        yarn install --dev
        if ($LASTEXITCODE -ne 0) { Write-Error "yarn install failed."; exit 1 }
    }

    # --- Run production webpack build ---
    if (-not $SkipProduction) {
        Write-Host "=== Building production bundles (webpack) ===" -ForegroundColor Cyan
        $env:NODE_OPTIONS = "--openssl-legacy-provider"
        
        if (Test-Path "dist") {
            Remove-Item -Recurse -Force "dist"
        }

        npx webpack --config ./webpack.prod.js --progress
        if ($LASTEXITCODE -ne 0) { Write-Error "Webpack production build failed."; exit 1 }
    } else {
        Write-Host "=== Skipping production build (using existing dist/) ===" -ForegroundColor Yellow
        if (-not (Test-Path "dist\main.bundle.js")) {
            Write-Error "dist\main.bundle.js not found. Run without -SkipProduction first."
            exit 1
        }
    }

    # --- Prepare app staging directory ---
    Write-Host "=== Preparing app staging directory ===" -ForegroundColor Cyan

    $appDir = Join-Path $ProjectRoot "app"
    if (Test-Path $appDir) {
        Remove-Item -Recurse -Force $appDir
    }
    New-Item -ItemType Directory -Path $appDir | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $appDir "dist") | Out-Null

    Copy-Item -Recurse -Force "dist\*" (Join-Path $appDir "dist")

    # Copy package.json but strip devDependencies so electron-packager
    # doesn't try to resolve build-only modules like @babel/core
    $pkg = Get-Content "package.json" -Raw | ConvertFrom-Json
    $pkg.PSObject.Properties.Remove("devDependencies")
    $pkg.PSObject.Properties.Remove("scripts")
    $pkg | ConvertTo-Json -Depth 10 | Set-Content (Join-Path $appDir "package.json") -Encoding UTF8

    # --- Install production dependencies in staging dir ---
    Write-Host "=== Installing production dependencies in staging directory ===" -ForegroundColor Cyan
    Push-Location $appDir
    yarn install --production
    if ($LASTEXITCODE -ne 0) { Pop-Location; Write-Error "yarn install (production) failed."; exit 1 }
    Pop-Location

    # --- Package with electron-packager ---
    Write-Host "=== Packaging with electron-packager (win32-$Arch) ===" -ForegroundColor Cyan

    $iconPath = Join-Path $ProjectRoot "src\renderer\icons\flipflip_logo.ico"
    $outputName = "FlipFlip-win32-$Arch"

    npx electron-packager $appDir FlipFlip `
        --platform=win32 `
        --arch=$Arch `
        --icon="$iconPath" `
        --overwrite `
        --out=$ProjectRoot

    if ($LASTEXITCODE -ne 0) { Write-Error "electron-packager failed."; exit 1 }

    # --- Copy exe to project root for convenience ---
    $packagedDir = Join-Path $ProjectRoot $outputName
    $exeSrc = Join-Path $packagedDir "FlipFlip.exe"
    $exeDst = Join-Path $ProjectRoot "FlipFlip.exe"
    Copy-Item -Force $exeSrc $exeDst

    # --- Summary ---
    Write-Host ""
    Write-Host "=== Build complete ===" -ForegroundColor Green
    Write-Host "  Full package: $packagedDir\" -ForegroundColor White
    Write-Host "  Quick launch: $exeDst" -ForegroundColor White
    Write-Host ""
    Write-Host "Note: FlipFlip.exe in the project root is a convenience copy." -ForegroundColor Yellow
    Write-Host "The full packaged app (with all required resources) is in: $packagedDir\" -ForegroundColor Yellow

} finally {
    Pop-Location
}
