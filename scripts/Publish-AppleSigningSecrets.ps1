param(
    [Parameter(Mandatory)][string]$CertificatePath,
    [string]$AppProfilePath,
    [string]$ExtensionProfilePath,
    [string]$ApiKeyPath,
    [string]$ApiKeyId,
    [string]$ApiIssuerId
)
$ErrorActionPreference = 'Stop'
$peaceCallRepository = 'Jwillebr/PeaceCall'
$peaceCallSigningDirectory = Join-Path $env:LOCALAPPDATA 'PeaceCall\Signing'
$peaceCallOpenSSL = @('C:\Program Files\OpenSSL-Win64\bin\openssl.exe', 'C:\Program Files\Git\usr\bin\openssl.exe') | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $peaceCallOpenSSL) { throw 'OpenSSL not found.' }
if ([bool]$AppProfilePath -ne [bool]$ExtensionProfilePath) { throw 'Supply both app and extension profiles together, or omit both until they are created.' }
foreach ($peaceCallInputFile in (@($CertificatePath, $AppProfilePath, $ExtensionProfilePath) | Where-Object { $_ })) { if (-not (Test-Path -LiteralPath $peaceCallInputFile -PathType Leaf)) { throw 'A specified signing input file is missing.' } }
if ($ApiKeyPath -and (-not (Test-Path -LiteralPath $ApiKeyPath -PathType Leaf) -or $ApiKeyId -notmatch '^[A-Z0-9]{10}$' -or $ApiIssuerId -notmatch '^[0-9a-fA-F-]{36}$')) { throw 'A valid API key file, 10-character key ID, and issuer UUID are required together.' }
Add-Type -AssemblyName System.Security
$peaceCallPasswordFile = Join-Path $peaceCallSigningDirectory 'distribution-password.dpapi'
$peaceCallPrivateKey = Join-Path $peaceCallSigningDirectory 'distribution-private.pem'
$peaceCallP12 = Join-Path $peaceCallSigningDirectory 'PeaceCall-distribution.p12'
$peaceCallCertificate = Join-Path $peaceCallSigningDirectory 'apple-distribution.pem'
$peaceCallProtected = [IO.File]::ReadAllBytes($peaceCallPasswordFile)
$peaceCallSecret = [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($peaceCallProtected, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser))
$peaceCallOldPass = $env:PEACE_CALL_OPENSSL_PASSPHRASE
function Set-PeaceCallSecret([string]$Name, [string]$Value) {
    $peaceCallGh = (Get-Command gh -ErrorAction Stop).Source
    $peaceCallProcessInfo = [Diagnostics.ProcessStartInfo]::new()
    $peaceCallProcessInfo.FileName = $peaceCallGh
    $peaceCallProcessInfo.Arguments = 'secret set ' + $Name + ' --repo ' + $peaceCallRepository
    $peaceCallProcessInfo.UseShellExecute = $false
    $peaceCallProcessInfo.CreateNoWindow = $true
    $peaceCallProcessInfo.RedirectStandardInput = $true
    $peaceCallProcess = [Diagnostics.Process]::new()
    $peaceCallProcess.StartInfo = $peaceCallProcessInfo
    try {
        $null = $peaceCallProcess.Start()
        $peaceCallProcess.StandardInput.Write($Value)
        $peaceCallProcess.StandardInput.Close()
        $peaceCallProcess.WaitForExit()
        if ($peaceCallProcess.ExitCode -ne 0) { throw ('Could not store GitHub secret: ' + $Name) }
    } finally { $peaceCallProcess.Dispose() }
    Write-Output ('Stored encrypted GitHub secret: ' + $Name)
}
try {
    $env:PEACE_CALL_OPENSSL_PASSPHRASE = $peaceCallSecret
    & $peaceCallOpenSSL x509 -inform DER -in $CertificatePath -out $peaceCallCertificate
    if ($LASTEXITCODE -ne 0) { throw 'Expected the Apple Distribution .cer downloaded from Apple.' }
    # Apple's security import requires this interoperable PKCS#12 encoding.
    # The original local PEM remains encrypted with its existing strong passphrase.
    & $peaceCallOpenSSL pkcs12 -export -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -in $peaceCallCertificate -inkey $peaceCallPrivateKey -passin env:PEACE_CALL_OPENSSL_PASSPHRASE -passout env:PEACE_CALL_OPENSSL_PASSPHRASE -out $peaceCallP12 -name 'Peace Call Apple Distribution'
    if ($LASTEXITCODE -ne 0) { throw 'The certificate does not match the locally generated private key, or P12 export failed.' }
    Set-PeaceCallSecret 'APPLE_DISTRIBUTION_P12_BASE64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes($peaceCallP12)))
    Set-PeaceCallSecret 'APPLE_DISTRIBUTION_P12_PASSWORD' $peaceCallSecret
    if ($AppProfilePath) {
        Set-PeaceCallSecret 'APPLE_APP_PROFILE_BASE64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $AppProfilePath))))
        Set-PeaceCallSecret 'APPLE_EXTENSION_PROFILE_BASE64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $ExtensionProfilePath))))
    }
    if ($ApiKeyPath) {
        Set-PeaceCallSecret 'ASC_PRIVATE_KEY_BASE64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $ApiKeyPath))))
        Set-PeaceCallSecret 'ASC_KEY_ID' $ApiKeyId
        Set-PeaceCallSecret 'ASC_ISSUER_ID' $ApiIssuerId
    }
} finally { $env:PEACE_CALL_OPENSSL_PASSPHRASE = $peaceCallOldPass; $peaceCallSecret = $null }
Write-Output 'Signing inputs are stored as encrypted repository Actions secrets. Private material was not added to Git or printed.'
