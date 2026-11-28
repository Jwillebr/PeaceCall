# Sign and install Peace Call from Windows

Route: Windows laptop → GitHub-hosted Mac → App Store Connect → TestFlight on your iPhone. Your wife's Mac is not needed. A successful upload still needs Apple processing and internal tester assignment before installation.

## Current setup

- Repository: `Jwillebr/PeaceCall`.
- Apple Team ID: `Y5C28FM2D3`.
- App identifier: `com.jwillebr.PeaceCall`.
- Call Directory extension identifier: `com.jwillebr.PeaceCall.CallDirectory`.
- Shared App Group: `group.com.jwillebr.PeaceCall`.
- GitHub repository variables for these identifiers are configured. These are identifiers, not credentials.
- Signing/upload runs only through the manually started **Sign and upload to TestFlight** workflow on `main`. Ordinary pushes and pull requests do not receive its signing secrets.
- The workflow validates both profiles, installs a temporary signing identity, archives and exports the app, verifies the signed app and extension, and optionally uploads. Temporary signing material is removed in an always-run cleanup step on the ephemeral runner. The signed IPA artifact is retained for seven days.
- The optional reporting extension is excluded. No external reporting service or reputation database is part of this build.

## 1. Create an Apple Distribution certificate

The public certificate request was generated at:

```text
C:\Users\Jake.Willebrandt\AppData\Local\PeaceCall\Signing\PeaceCall.certSigningRequest
```

The matching private key is encrypted in that same local application-data folder, outside the OneDrive project. Its random password is protected by Windows DPAPI for the current Windows user. Neither value is committed to Git. Retain access to that Windows account and folder until signing is configured. If you already have a valid distribution identity you want to reuse, do not revoke it; the helper below assumes the newly generated request.

In a browser on Windows:

1. Sign in to [Apple Developer → Certificates](https://developer.apple.com/account/resources/certificates/list).
2. Choose **+**, then **Apple Distribution**, then Continue.
3. Upload `PeaceCall.certSigningRequest`, generate the certificate, and download the `.cer` file. Keep its exact download path. The private key stays on Windows; the CSR is public.

If Apple requests authentication, a new legal agreement, or a membership renewal, complete it yourself. A developer membership alone does not provide a certificate or a private key. Do not paste passwords, private keys, or the DPAPI file into chat.

For regeneration on this laptop, `scripts/New-AppleSigningRequest.ps1` creates a request and encrypted local key only if the files do not already exist. It never overwrites an existing key. The `.p12` packaging helper verifies that Apple's returned certificate matches the key.

## 2. Register identifiers and the shared group

In [Apple Developer → Identifiers](https://developer.apple.com/account/resources/identifiers/list):

1. Register an explicit iOS App ID named **Peace Call** with bundle ID `com.jwillebr.PeaceCall`. Enable **App Groups**.
2. Register the explicit extension App ID **Peace Call Directory** with bundle ID `com.jwillebr.PeaceCall.CallDirectory`. Enable **App Groups**.
3. Register the App Group `group.com.jwillebr.PeaceCall`.
4. Edit **each** of the two App IDs and select that same App Group in its App Groups configuration. Save both.

If an identifier is unavailable or you already registered different identifiers, stop and update the repository variables and portal registration consistently before generating profiles. Do not change a bundle identifier after its first App Store Connect upload without planning a separate app record.

## 3. Create two distribution profiles

In [Apple Developer → Profiles](https://developer.apple.com/account/resources/profiles/list), choose **+ → Distribution → App Store Connect**. Create one profile for each App ID, selecting the **same Apple Distribution certificate from step 1**:

| Target | Bundle ID | Suggested profile name |
| --- | --- | --- |
| App | `com.jwillebr.PeaceCall` | `PeaceCall AppStore` |
| Extension | `com.jwillebr.PeaceCall.CallDirectory` | `PeaceCall Directory AppStore` |

Download both `.mobileprovision` files. Do not choose Development or Ad Hoc. Both profiles must carry the shared App Group. The runner checks expiration, team, bundle ID, distribution type, App Group, and certificate/private-key compatibility before building.

## 4. Create the app record and upload API key

In [App Store Connect](https://appstoreconnect.apple.com/):

1. Go to **Apps → + → New App**. Choose iOS, a name available in your account, English, bundle ID `com.jwillebr.PeaceCall`, and SKU `PeaceCall-iOS-001`. Only create an app record for the main app; the extension is embedded.
2. Under **Users and Access → Integrations → App Store Connect API → Team Keys**, request API access if Apple requires it. The Account Holder handles that request and any agreement.
3. Generate a team API key named **PeaceCall GitHub Upload** with the **Developer** role, which supports build uploads. Download the `.p8` once and record its **Key ID** and **Issuer ID**. This workflow expects a team key, not an individual key. Apple team keys apply across the apps allowed by their role; this workflow uses it only to validate/upload this build.

## 5. Store signing inputs in GitHub encrypted secrets

The certificate can be stored first by running the helper with only `-CertificatePath`. Add both profile paths once Apple has issued them. Supplying only one profile is rejected. No signing build can proceed until both profiles are present.

The helper accepts local file paths. It decrypts the local key password only in memory, packages the certificate/key as a password-protected `.p12`, then sends values to GitHub's encrypted repository Actions secrets through stdin. No values are placed in command-line arguments, source files, or chat. Use your real download filenames:

```powershell
& 'C:\Users\Jake.Willebrandt\OneDrive - Future Electronics Inc\Documents\ChatGPT\spam blocker\scripts\Publish-AppleSigningSecrets.ps1' `
  -CertificatePath 'C:\Users\Jake.Willebrandt\Downloads\distribution.cer' `
  -AppProfilePath 'C:\Users\Jake.Willebrandt\Downloads\PeaceCall_AppStore.mobileprovision' `
  -ExtensionProfilePath 'C:\Users\Jake.Willebrandt\Downloads\PeaceCall_Directory_AppStore.mobileprovision' `
  -ApiKeyPath 'C:\Users\Jake.Willebrandt\Downloads\AuthKey_YOURKEYID.p8' `
  -ApiKeyId 'YOURKEYID' `
  -ApiIssuerId 'YOUR-ISSUER-UUID'
```

The key ID and issuer are metadata. The `.p8`, `.p12`, password, and profiles must not be pasted into chat or committed. The helper writes these secret names:

```text
APPLE_DISTRIBUTION_P12_BASE64
APPLE_DISTRIBUTION_P12_PASSWORD
APPLE_APP_PROFILE_BASE64
APPLE_EXTENSION_PROFILE_BASE64
ASC_PRIVATE_KEY_BASE64
ASC_KEY_ID
ASC_ISSUER_ID
```

Alternatively, existing signing identities can be supplied as these encrypted repository secrets using GitHub CLI or repository settings, without using the certificate-packaging helper. The signing certificate must be the one embedded in both profiles and must include its private key. No Apple account password is used by the hosted runner.

## 6. Start the hosted Mac signing build

From PowerShell, this first command signs/exports an IPA without uploading it:

```powershell
gh workflow run testflight.yml --repo Jwillebr/PeaceCall --ref main -f upload=false
```

After successful signing validation, upload a new build for TestFlight:

```powershell
gh workflow run testflight.yml --repo Jwillebr/PeaceCall --ref main -f upload=true
```

Or open **GitHub → PeaceCall → Actions → Sign and upload to TestFlight → Run workflow**. Select `main`; enable the upload checkbox when ready. Build numbers automatically change for each run/retry. This does not submit a public App Store release, invite external testers, or guarantee Apple processing succeeds. The workflow's default upload choice is off.

The workflow uses `macos-26` and checks for Xcode/iOS SDK 26 or later. Its [first successful signed export](https://github.com/Jwillebr/PeaceCall/actions/runs/46200565330) verified the app and extension signatures, identifiers, and shared App Group. The [successful upload run](https://github.com/Jwillebr/PeaceCall/actions/runs/46201676941) also passed Apple's validation and upload after the registered app record and encrypted API key were configured. Both targets explicitly declare iPhone-only support. Upload success does not by itself establish processing completion, tester assignment, or installation.

The read-only `scripts/app-store-status.cjs` helper can check Apple processing and internal beta states from Windows. Supply the downloaded key's local path, Key ID, and Issuer ID through its `--key-file`, `--key-id`, and `--issuer` arguments. It does not print private keys or authorization tokens, change build state, or invite testers.

## 7. Install on your iPhone

1. Wait for Apple to finish processing the uploaded build under **App Store Connect → Peace Call → TestFlight**. Resolve any processing or compliance errors Apple reports. This app uses operating-system encryption only; its current Info.plist declares no non-exempt encryption. Review that declaration if app encryption/network behavior changes.
2. Create an **Internal Testing** group, add your App Store Connect user, and assign the processed build. If Apple presents any terms, accept them yourself. External testing follows a different review/invitation process and is outside this first install.
3. On your iPhone, install Apple's **TestFlight** app from the App Store and sign in with the Apple Account that has access to this internal test. Accept the invitation and tap Install.
4. Open Peace Call, then enable it under **Settings → Apps → Phone → Call Blocking & Identification**. Return to Peace Call and refresh.
5. The native app starts with an empty list. Add a number you control and use the physical-device checklist before relying on it. No real spam feed, universal carrier validation, or automatic external reporting has been added.

## Primary references

- [Apple: App Store Connect distribution profiles](https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile/)
- [Apple: add an app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app)
- [Apple: API keys](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/)
- [Apple: upload builds and current Xcode requirements](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
- [Apple: TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- [GitHub: Apple signing on hosted macOS runners](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications)
