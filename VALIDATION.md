# Validation record — November 28, 2026

Performed in the Windows development workspace:

- Passed: `Run-40-Call-Simulation.cmd --no-pause` executed the decision model locally and saved 40 per-call decisions in unique text/JSON result files. The fictional demo with protection enabled and no overrides produced 20 would-block results and 20 would-ring results (8 labels, 12 unclassified). No local spam reports or external reports were created. This runner does not control a browser, access its storage, or execute native iOS code.
- Passed: 27 Node.js tests for the Windows model, including precedence, matching, number/schema validation, 40-call samples, report-only behavior, opt-in report blocking, native demo import, and serialization.
- Passed: real-browser checks in installed Chrome and Edge using isolated temporary profiles: demo review/apply, 40-call sample, persisted choices after reload, removal restoring a feed rule, safe label rendering, report-only versus opt-in blocking, cancellation, invalid and valid file imports, invalid numbers, hidden caller ID, and preservation of unreadable storage. No runtime errors were observed.
- Passed: desktop and 390px browser layouts have no horizontal overflow. Desktop and narrow-width screenshots were generated and visually inspected for the Windows prototype.
- Passed: syntax checks for Windows application code and browser-test script. The browser prototype runs from local files without a server or npm dependencies.
- Passed: default project JSON parsing, all source path references, plist/entitlement references, and Call Directory embedding configuration.
- Passed: XML parsing of the app plist, extension plist, App Group entitlement, and baseline privacy manifest.
- Passed: demo feed JSON parsing and explicit fictional-data labeling.
- Passed: Node.js syntax check for the optional reporting configuration generator.
- Passed: isolated configuration-generator exercise with temporary fixtures. Confirmed addition of the reporting target, associated-domain generation, XML escaping, and rejection of HTTP, example/invalid/localhost hosts, credentials, and query strings. No network request or real report was sent.
- Checked: no TODO, FIXME, forced `try!`, or `fatalError` placeholders in app/extension/core source.

Performed in GitHub Actions after publication to [Jwillebr/PeaceCall](https://github.com/Jwillebr/PeaceCall):

- Passed: [Windows workflow](https://github.com/Jwillebr/PeaceCall/actions/runs/46194826368), including all 27 model tests and application syntax validation.
- Passed: [native workflow](https://github.com/Jwillebr/PeaceCall/actions/runs/46194826406) on a hosted Mac: 15 Swift tests with zero failures, Xcode project generation, unsigned simulator compilation of the app and Call Directory extension, and optional reporting extension typecheck.
- No Apple signing credentials were uploaded. Swift/Xcode still do not run locally on the Windows laptop; the native validation used GitHub's hosted macOS runner.

At initial publication, signing and device testing were still outstanding. Signing was subsequently verified as recorded below; upload, installation, physical iPhone tests, and carrier coverage verification remain outstanding.

## TestFlight preparation

- Apple Team ID and proposed app/extension/App Group identifiers are configured as GitHub repository variables. These are public identifiers, not signing credentials.
- A public CSR and matching encrypted private key were generated on the Windows laptop outside the OneDrive repository. The random passphrase is protected for the current Windows user with DPAPI. The private key and passphrase were not uploaded to Git or chat.
- Passed: 12 unit tests for signing configuration and profile validation, both locally and on the [updated hosted Mac run](https://github.com/Jwillebr/PeaceCall/actions/runs/46195892402).
- Passed: updated SDK compatibility check, 15 Swift tests, simulator build, reporting typecheck, and an unsigned Release device archive with the 1024px app icon on that hosted Mac run.
- Passed: [updated Windows workflow](https://github.com/Jwillebr/PeaceCall/actions/runs/46195892403), including the 27 model tests and signing-helper syntax checks. The subsequent secret-input helper adjustment also passed local PowerShell parsing; it sends secret values through stdin without a trailing newline.
- Prepared: manually dispatched signing/export/upload workflow with temporary runner keychain, two explicit distribution profiles, exported signature/entitlement validation, optional App Store Connect upload, and cleanup. Actual certificate import, signed archive/export, upload, Apple processing, and TestFlight installation are **not verified yet** because the Apple-issued signing credentials have not been supplied.

Certificate setup progressed after that preparation: the Apple Distribution certificate downloaded from Apple was checked against both the CSR and the encrypted local private key, and its team matches `Y5C28FM2D3`. The password-protected distribution identity and its password were stored successfully in the repository's encrypted `APPLE_DISTRIBUTION_P12_BASE64` and `APPLE_DISTRIBUTION_P12_PASSWORD` secrets. The certificate-only helper path was executed successfully. App/extension profiles and the App Store Connect upload API key are still missing, so signed archive/export, upload, and installation remain unverified.

## First signed archive and export

- Both Apple-issued App Store Connect profiles were validated against their explicit bundle identifiers, team, shared App Group, expiration dates, and the same distribution certificate, then stored as encrypted GitHub secrets.
- Corrected Windows PKCS#12 export compatibility for macOS Keychain import and overrode XcodeGen's device-specific development signing identity at both Release targets.
- Passed: [signed workflow run 46200565330](https://github.com/Jwillebr/PeaceCall/actions/runs/46200565330), including resolved target signing settings, signed device archive, App Store Connect IPA export, and signature/identifier/App Group verification for both the app and extension.
- Artifact `PeaceCall-signed-3-1` was retained for seven days. Temporary runner signing material was cleaned up successfully.
- Upload was explicitly disabled for this validation run. App Store Connect upload/API key setup, Apple processing, TestFlight installation, and physical device/carrier behavior remain unverified.

## First accepted App Store Connect upload

- Verified the new team API key against the registered Peace Call app through Apple's API without displaying private key material or tokens. Stored upload credentials in encrypted GitHub repository secrets.
- Apple's initial validation detected XcodeGen's target defaults enabling iPad support alongside portrait-only orientation settings. Corrected both targets to explicitly support iPhone only and added checks of resolved build settings and exported `UIDeviceFamily` values.
- Passed: [upload run 46201676941](https://github.com/Jwillebr/PeaceCall/actions/runs/46201676941), including signing, IPA export, signature/App Group/device-family verification, Apple's binary validation, upload, and runner cleanup. Apple's uploader reported `VERIFY SUCCEEDED` and `UPLOAD SUCCEEDED` with no errors.
- At the time of the first post-upload check, Apple had not yet exposed the new build in its builds API. Processing completion, internal tester assignment, TestFlight installation, and physical device/carrier behavior were not established by upload acceptance alone.
- Added and exercised a read-only Windows App Store Connect status helper. Private keys stay outside the repository and authorization tokens are not logged.

No carrier compatibility, spam-detection accuracy, report-delivery guarantee, App Store readiness, or Apple live-lookup approval has been established. Use the Mac build steps and device test checklist before distribution.
