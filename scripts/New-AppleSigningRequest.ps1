param()
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Run this script in PowerShell on Windows.' }
$peaceCallOpenSSL = Get-Command openssl -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1
if (-not $peaceCallOpenSSL) {
    $peaceCallOpenSSL = @('C:\Program Files\OpenSSL-Win64\bin\openssl.exe', 'C:\Program Files\Git\usr\bin\openssl.exe') | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $peaceCallOpenSSL) { throw 'OpenSSL is required. This laptop has it through Git for Windows or OpenSSL-Win64.' }
$peaceCallSigningDirectory = Join-Path $env:LOCALAPPDATA 'PeaceCall\Signing'
New-Item -ItemType Directory -Path $peaceCallSigningDirectory -Force | Out-Null
if ((Get-Item -LiteralPath $peaceCallSigningDirectory).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Signing directory must not be a filesystem link.' }
$peaceCallPrivateKey = Join-Path $peaceCallSigningDirectory 'distribution-private.pem'
$peaceCallPasswordFile = Join-Path $peaceCallSigningDirectory 'distribution-password.dpapi'
$peaceCallRequest = Join-Path $peaceCallSigningDirectory 'PeaceCall.certSigningRequest'
if ((Test-Path -LiteralPath $peaceCallPrivateKey) -or (Test-Path -LiteralPath $peaceCallPasswordFile) -or (Test-Path -LiteralPath $peaceCallRequest)) {
    if ((Test-Path -LiteralPath $peaceCallPrivateKey) -and (Test-Path -LiteralPath $peaceCallPasswordFile) -and (Test-Path -LiteralPath $peaceCallRequest)) {
        Write-Output ('Existing signing request retained: ' + $peaceCallRequest)
        exit 0
    }
    throw 'Incomplete signing files already exist. Inspect them before creating a new key; this script will not overwrite keys.'
}
Add-Type -AssemblyName System.Security
$peaceCallPasswordBytes = New-Object byte[] 32
$peaceCallRandom = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $peaceCallRandom.GetBytes($peaceCallPasswordBytes) } finally { $peaceCallRandom.Dispose() }
$peaceCallSecret = [Convert]::ToBase64String($peaceCallPasswordBytes)
$peaceCallProtected = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($peaceCallSecret), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[IO.File]::WriteAllBytes($peaceCallPasswordFile, $peaceCallProtected)
$peaceCallOldPass = $env:PEACE_CALL_OPENSSL_PASSPHRASE
try {
    $env:PEACE_CALL_OPENSSL_PASSPHRASE = $peaceCallSecret
    & $peaceCallOpenSSL req -new -newkey rsa:2048 -sha256 -passout env:PEACE_CALL_OPENSSL_PASSPHRASE -keyout $peaceCallPrivateKey -out $peaceCallRequest -subj '/CN=Peace Call Distribution'
    if ($LASTEXITCODE -ne 0) { throw 'OpenSSL could not create the signing request.' }
    & $peaceCallOpenSSL req -in $peaceCallRequest -noout -verify
    if ($LASTEXITCODE -ne 0) { throw 'The certificate request failed verification.' }
} finally {
    $env:PEACE_CALL_OPENSSL_PASSPHRASE = $peaceCallOldPass
    $peaceCallSecret = $null
    [Array]::Clear($peaceCallPasswordBytes, 0, $peaceCallPasswordBytes.Length)
}
Write-Output ('Public certificate request for Apple: ' + $peaceCallRequest)
Write-Output 'The private key is encrypted. Its password is protected for this Windows user with DPAPI. Neither value was printed or uploaded.'
