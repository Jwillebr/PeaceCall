# Peace Call

**Product scope:** the goal is automatic spam identification and fewer unwanted calls and voicemails. The installed TestFlight build currently provides saved-list matching only; it does not yet achieve that goal. See [automatic protection requirements and platform constraints](docs/AUTOMATIC-PROTECTION.md) before extending the prototype.

**Confirmed cost constraint:** no paid screening subscription. For the user's Verizon line, [check the documented included Call Filter and Terminate controls](docs/VERIZON-FREE-PROTECTION.md). Those are carrier features, not capabilities currently implemented by Peace Call. The app's automatic reputation-data source remains unselected.

**Using a Windows laptop? Start with [WINDOWS-START-HERE.md](WINDOWS-START-HERE.md).** Double-click `Start-PeaceCall.cmd` for the local simulator. It needs no Mac, account, package installation, or server. It simulates the blocking decisions; it cannot block real iPhone calls.

**To sign and install on an iPhone from Windows**, follow [TestFlight setup](docs/TESTFLIGHT-FROM-WINDOWS.md). The GitHub-hosted Mac workflow has signed, exported, and uploaded the app and extension successfully. Internal TestFlight assignment and physical iPhone installation/testing remain the next steps.

To get the project from GitHub, run `git clone https://github.com/Jwillebr/PeaceCall.git` or use **Code → Download ZIP** and extract it. Double-click `Run-40-Call-Simulation.cmd` to run the 40-call model directly (requires Node.js). The fictional demo produces 20 would-block decisions and 20 would-ring decisions with no personal overrides. Generated results stay in the ignored `artifacts/` folder.

A native iPhone starter for a quieter phone, using SwiftUI, CallKit, and an optional IdentityLookupUI reporting extension. U.S./Canada first; iOS 17 or later. Working name only; availability has not been checked.

**Status:** source published at [Jwillebr/PeaceCall](https://github.com/Jwillebr/PeaceCall). GitHub Actions passed 27 Windows model tests and 15 native Swift tests. A hosted Mac successfully generated the Xcode project, built the app and Call Directory extension, and typechecked the optional reporting extension. The [successful upload run](https://github.com/Jwillebr/PeaceCall/actions/runs/46201676941) verified signatures, App Group entitlements, and iPhone-only device families, then passed Apple's binary validation and upload. Apple processing completed and the user confirmed installation on an iPhone through TestFlight. Real call-blocking effectiveness and carrier/voicemail behavior have not been verified. No production spam database, campaign detector, reporting server, or Apple live-lookup approval is included. This is a development starter, not a released spam protection service.

## What this build implements

- An iOS Call Directory extension that automatically blocks exact numbers from a loaded list, including while the main app is closed.
- Caller labels, personal blocking choices, and personal exceptions that override imported rules within Peace Call.
- Validated JSON reputation imports with a review step; imports replace the previous feed.
- Private local reports, optional blocking when recording a report, deletion, and explicit JSON export.
- Atomic shared storage, sorted and deduplicated system entries, incremental list replacement, and visible reload errors.
- An optional Phone-app reporting extension that uses Apple's reporting transport after the user consents. It is excluded from the default build until you configure your own server.

The app starts empty. The demonstration file contains fictional numbers, not spam intelligence. Without a real reputation source, it blocks only numbers you add or import.

## Native iPhone build (later; requires a macOS build environment)

1. Copy this folder to your Mac. Install the current stable Xcode, open it once, and add your Apple Developer account in Xcode Settings → Accounts. Connect your iPhone and enable Developer Mode if Xcode requests it.
2. Install [XcodeGen](https://github.com/yonaskolb/XcodeGen), a project-generation tool. The app itself uses Apple frameworks and has no third-party runtime dependencies.

   ```sh
   brew install xcodegen
   ```

3. In Terminal, change to the copied project folder and run:

   ```sh
   cp Config/Local.xcconfig.example Config/Local.xcconfig
   ```

   Edit `Config/Local.xcconfig`: choose a unique reverse-domain bundle ID, a matching App Group ID starting with `group.`, and your Apple Team ID. These are identifiers, not passwords. Do not send your Apple account password, certificates, or signing keys to this chat.

4. Generate and open the project:

   ```sh
   xcodegen generate --spec project.json
   open PeaceCall.xcodeproj
   ```

5. In Xcode → Signing & Capabilities, select your team for **PeaceCall** and **CallDirectory**. Register the App Group with your developer account, enable it for both targets, and confirm both use exactly the group named in `Local.xcconfig`. If necessary, use Xcode's `+ Capability` → App Groups to register/select it. Automatic signing still needs valid registered identifiers and entitlements.
6. Select the **PeaceCall** scheme and your connected iPhone, then Run. Enable Peace Call under Settings → Apps → Phone → Call Blocking & Identification. Return to the app and tap **Refresh protection**. Older Settings layouts place Phone directly under Settings.
7. Add a number you control and perform the device checks in [docs/DEVICE-TESTING.md](docs/DEVICE-TESTING.md). Do not test by blocking an essential contact or waiting for an actual emergency call.

Tests and an unsigned simulator build:

```sh
swift test
xcodegen generate --spec project.json
xcodebuild -project PeaceCall.xcodeproj -scheme PeaceCall \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO build
```

Simulator compilation is useful; cellular blocking needs a physical iPhone. [GitHub Actions](https://github.com/Jwillebr/PeaceCall/actions) runs Windows validation and unsigned native builds on a hosted Mac; both initial workflows passed on November 28, 2026. Re-run project generation after adding files or changing project settings in the spec. App icon artwork, release privacy review, and App Store assets remain release work.

## Phone numbers and data

U.S./Canadian 10-digit inputs normalize to `+1…`; international inputs require `+` and a country code. Structural validation does not establish that a number exists or who owns it. Extension numbers, short codes, and anonymous caller IDs are unsupported.

See [Examples/reputation-demo.json](Examples/reputation-demo.json) for the feed format. Allowed imported actions are `block` and `identify`. Labels must be 1–60 characters. A feed must have unique normalized numbers, a source, an ISO 8601 timestamp, and `schemaVersion: 1`. This version limits imports to 50,000 entries and 10 MB. Import only a source you trust: a list can block legitimate callers. Personal choices take priority; removing a personal choice restores any matching imported rule.

Local reports contain the entered number, category, UUID, and recording time. They do not contain an automatically observed call time, call audio, or evidence that the number's owner placed the call. The default app has no network client, analytics, contacts access, or microphone access. It writes an App Group snapshot with file protection until the first device unlock after restart. Device backups and exported copies need to be considered when describing privacy to end users. Deleting the app's report history does not delete exported copies.

## Apple's practical limits

Call Directory matches a list registered with iOS; it does not call our code with each incoming cellular number. It cannot provide a complete cellular call log, read call audio, or tell us exactly how many calls iOS blocked. The dashboard therefore displays configured entries, not invented blocked-call counts. It cannot guarantee detection of newly rotated or spoofed numbers. Personal exceptions affect only this extension, not carrier filtering, other apps, or system block lists.

The design operates on the iPhone without carrier-specific subscriptions or integrations. Compatibility across every carrier, prepaid/postpaid plan, region, Wi-Fi Calling setup, and dual-SIM arrangement is a test goal, not a verified claim. Number presentation, regional feature availability, OS behavior, and other filters can affect results. Calls in third-party messaging apps are outside this starter's scope.

Apple's system reporting extension is initiated by the person from the Phone app; this project does not silently send reports about every blocked call. There is no carrier or regulator reporting integration. Live detection against a server is a separate feature requiring reputation data, infrastructure, and Apple's validation.

## Next development steps

1. Finish internal TestFlight setup, then complete physical iPhone and carrier tests. Signing, IPA export, Apple's upload validation, and upload already pass on GitHub's hosted Mac.
2. Select a licensed, maintained U.S./Canadian reputation source and its correction/removal process. Prefer labels for uncertain numbers; require strong evidence and expiration for shared blocking decisions. Never promote an individual report directly into everyone's block list.
3. Deploy a consent-based report receiver and enable the optional reporting extension using [docs/REPORTING.md](docs/REPORTING.md). Add authentication/abuse controls, retention/deletion, and delivery validation before accepting public reports.
4. Add Apple's Live Caller ID Lookup extension and PIR service for fresh server-based lookups. This is not a plain REST request in the Call Directory callback. Follow Apple's relay onboarding/endpoint validation and privacy-preserving server protocol. A developer membership alone does not establish approval.
5. Finish accessibility/device QA, app icon, privacy disclosures, security review, TestFlight, and App Store submission. No release or account changes have been made by this starter.

## Primary references

- [Apple: identifying and blocking calls](https://developer.apple.com/documentation/callkit/identifying-and-blocking-calls)
- [Apple: incremental directory updates](https://developer.apple.com/documentation/callkit/cxcalldirectoryextensioncontext/isincremental)
- [Apple: SMS and Call Spam Reporting](https://developer.apple.com/documentation/identitylookup/sms-and-call-spam-reporting)
- [Apple: Live Caller ID Lookup requirements](https://developer.apple.com/documentation/identitylookup/getting-up-to-date-calling-and-blocking-information-for-your-app)
- [Apple: Live Caller ID Lookup privacy](https://developer.apple.com/documentation/identitylookup/understanding-how-live-caller-id-lookup-preserves-privacy)
- [Apple: PIR service example](https://github.com/apple/pir-service-example)

References reviewed November 28, 2026. Confirm SDK requirements in the Xcode version used to build.
