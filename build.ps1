[CmdletBinding()]
param(
    [string]$DependencyDirectory
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$source = Join-Path $root 'src'
$build = Join-Path $root 'build'
$cache = Join-Path $build 'cache'
$dependencies = Join-Path $build 'dependencies'
$release = Join-Path $build 'release'
$rootExecutable = Join-Path $root 'Wallpaper Studio.exe'
$appIcon = Join-Path $source 'wallpaper-studio.ico'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$metadata = Join-Path $env:WINDIR 'System32\WinMetadata'

if (!(Test-Path -LiteralPath $compiler)) {
    throw 'Install .NET Framework 4.8 on Windows before building.'
}
if (!(Test-Path -LiteralPath (Join-Path $metadata 'Windows.Media.winmd'))) {
    throw 'Windows WinRT metadata is missing. Build on Windows 10 version 1809 or later, or Windows 11.'
}
New-Item -ItemType Directory -Force -Path $cache, $dependencies, $release | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Assert-FileHash([string]$Path, [string]$Hash) {
    if (!(Test-Path -LiteralPath $Path) -or (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ine $Hash) {
        throw "SHA-256 verification failed for $Path"
    }
}

function Get-VerifiedArchive([string]$Name, [string]$Url, [string]$Hash) {
    $destination = Join-Path $cache $Name
    if (Test-Path -LiteralPath $destination) {
        Assert-FileHash $destination $Hash
        return $destination
    }
    $temporary = Join-Path $cache ([guid]::NewGuid().ToString('N') + '.download')
    try {
        Write-Host "Downloading $Name"
        $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
        $downloaded = $false
        if ($curl) {
            & $curl.Source --fail --location --silent --show-error --connect-timeout 20 --max-time 180 --output $temporary $Url
            $downloaded = $LASTEXITCODE -eq 0
        } else {
            try {
                Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $temporary -TimeoutSec 180
                $downloaded = $true
            } catch {
                Write-Verbose $_.Exception.Message
            }
        }
        $node = Get-Command node.exe -ErrorAction SilentlyContinue
        if (!$downloaded -and $node) {
            Write-Host "Retrying $Name with the available Node.js runtime"
            $downloadScript = 'fetch(process.argv[1], {signal: AbortSignal.timeout(180000)}).then(async response => { if (!response.ok) throw new Error(String(response.status)); await require("node:fs/promises").writeFile(process.argv[2], Buffer.from(await response.arrayBuffer())); }).catch(error => { console.error(error.message); process.exitCode = 1; });'
            & $node.Source -e $downloadScript $Url $temporary
            $downloaded = $LASTEXITCODE -eq 0
        }
        if (!$downloaded) { throw "Download failed for $Name. Check TLS/network settings or supply -DependencyDirectory." }
        Assert-FileHash $temporary $Hash
        Move-Item -LiteralPath $temporary -Destination $destination
        return $destination
    } finally {
        if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
    }
}

function Export-ArchiveFile([string]$Archive, [string]$Entry, [string]$Target) {
    $zip = [IO.Compression.ZipFile]::OpenRead($Archive)
    try {
        $file = $zip.GetEntry($Entry)
        if (!$file) { throw "Dependency archive is missing $Entry" }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($file, $Target, $true)
    } finally {
        $zip.Dispose()
    }
}

$audioHash = 'BC4BACC3B8B28D898F1671B79F216CCA439F95EB60CD32D3E3ECAFBECAC42780'
$runtimeHash = '04940F5A1EFD33F57C491A797FD67C4158AA22B0147ED1A4A4C602FA1D60F580'
$audio = Join-Path $dependencies 'NAudio.dll'
$runtime = Join-Path $dependencies 'System.Runtime.dll'

if ($DependencyDirectory) {
    $importAudio = Join-Path $DependencyDirectory 'NAudio.dll'
    $importRuntime = Join-Path $DependencyDirectory 'System.Runtime.dll'
    Assert-FileHash $importAudio $audioHash
    Assert-FileHash $importRuntime $runtimeHash
    Copy-Item -LiteralPath $importAudio -Destination $audio
    Copy-Item -LiteralPath $importRuntime -Destination $runtime
} else {
    if (!(Test-Path -LiteralPath $audio)) {
        $archive = Get-VerifiedArchive 'naudio.1.10.0.nupkg' 'https://api.nuget.org/v3-flatcontainer/naudio/1.10.0/naudio.1.10.0.nupkg' 'E4A80EED41DAD794695F9C114432DE4667D20BDFA80825AA94D159708CF29217'
        Export-ArchiveFile $archive 'lib/net35/NAudio.dll' $audio
    }
    if (!(Test-Path -LiteralPath $runtime)) {
        $archive = Get-VerifiedArchive 'microsoft.netframework.referenceassemblies.net48.1.0.3.nupkg' 'https://api.nuget.org/v3-flatcontainer/microsoft.netframework.referenceassemblies.net48/1.0.3/microsoft.netframework.referenceassemblies.net48.1.0.3.nupkg' '8A7E348538E7EB91351696911689F49E3D4F63F8BAB517432BBE159B8B1104A2'
        Export-ArchiveFile $archive 'build/.NETFramework/v4.8/Facades/System.Runtime.dll' $runtime
    }
}
Assert-FileHash $audio $audioHash
Assert-FileHash $runtime $runtimeHash
Assert-FileHash (Join-Path $source 'web\blackletter.ttf') 'D64AFC0547059DD2E4A78DA48BDA0ABA0A9901BE58C7F8C201A8B2B6B4492CC8'

$arguments = @(
    '/nologo', '/nowarn:1701', '/target:winexe', '/optimize+', '/platform:anycpu', '/codepage:65001',
    '/r:System.Drawing.dll', '/r:System.Web.Extensions.dll', '/r:System.Windows.Forms.dll', '/r:System.IO.Compression.dll',
    ('/r:' + $audio), ('/r:' + $runtime), ('/resource:' + $audio + ',NAudio.dll'),
    ('/win32icon:' + $appIcon), ('/resource:' + $appIcon + ',wallpaper-studio.ico'),
    ('/out:' + (Join-Path $release 'Wallpaper Studio.exe'))
)
$arguments += @(Get-ChildItem -LiteralPath $metadata -Filter '*.winmd' -File | Sort-Object Name | ForEach-Object { '/r:' + $_.FullName })
$arguments += @(Get-ChildItem -LiteralPath (Join-Path $source 'web') -File | Sort-Object Name | ForEach-Object { '/resource:' + $_.FullName + ',' + $_.Name })
$arguments += @('StudioApp.cs', 'Sampler.cs', 'MediaBridge.cs', 'Install.cs') | ForEach-Object { Join-Path $source $_ }
Write-Host 'Building Wallpaper Studio'
& $compiler @arguments
if ($LASTEXITCODE -ne 0) { throw "C# compilation failed with code $LASTEXITCODE" }
Copy-Item -LiteralPath (Join-Path $root 'LICENSE'), (Join-Path $root 'THIRD_PARTY_NOTICES.md') -Destination $release
$releaseLicenses = Join-Path $release 'licenses'
New-Item -ItemType Directory -Force -Path $releaseLicenses | Out-Null
Copy-Item -LiteralPath (Join-Path $root 'licenses\NAudio-LICENSE.txt'), (Join-Path $root 'licenses\font-OFL.txt') -Destination $releaseLicenses
$temporaryExecutable = Join-Path $root ([guid]::NewGuid().ToString('N') + '.exe.tmp')
try {
    Copy-Item -LiteralPath (Join-Path $release 'Wallpaper Studio.exe') -Destination $temporaryExecutable
    if (Test-Path -LiteralPath $rootExecutable) {
        [IO.File]::Replace($temporaryExecutable, $rootExecutable, [NullString]::Value)
    } else {
        [IO.File]::Move($temporaryExecutable, $rootExecutable)
    }
} finally {
    if (Test-Path -LiteralPath $temporaryExecutable) { Remove-Item -LiteralPath $temporaryExecutable }
}
Write-Host ('Built ' + (Join-Path $release 'Wallpaper Studio.exe'))
Write-Host ('Updated ' + $rootExecutable)
