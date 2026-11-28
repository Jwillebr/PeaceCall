# Optional Phone-app reporting extension

The default project records private local notes only. `Reporting/ReportingViewController.swift` is an optional integration using IdentityLookupUI. It is not part of `project.json`, has no built-in destination, and does not send anything until a real endpoint is configured and a user submits a system report.

The system presents this extension after a person chooses Report in Phone Recents (or an applicable Messages reporting flow). It requires a separate enablement in iPhone settings. The consent switch starts off. The optional block switch starts off. Returning `reportJunkAndBlockSender` asks iOS to report and add the sender to the system block list, which is managed separately from Peace Call's own list. Cancelling or withholding consent does not submit a response.

## Configure your service

Deploy an HTTPS receiver on a domain you own. Implement Apple's reporting format rather than assuming it matches the local JSON export format. The system supplies communication details; the extension adds the selected reason and consent schema version through `userInfo`.

The service needs report validation, abuse/rate controls, secure storage, a defined retention/deletion policy, privacy disclosures, and a process for reviewing mistaken or spoofed-number reports. An individual submission is an unverified allegation; do not automatically block that number for other users. This repository contains no receiver, moderation system, carrier submission API, or regulator submission API.

Configure the associated domain's `classificationreport` service for the extension's application identifier. Follow [Apple's reporting documentation](https://developer.apple.com/documentation/identitylookup/sms-and-call-spam-reporting) and [associated-domain setup](https://developer.apple.com/documentation/xcode/supporting-associated-domains); verify the current required server association format and entitlement in your SDK. Do not reuse a webcredentials-only association and assume reports will work.

From this project's root, with Node.js installed:

```sh
node scripts/enable-reporting.mjs https://YOUR-OWN-DOMAIN/v1/reports
xcodegen generate --spec project.reporting.generated.json
open PeaceCall.xcodeproj
```

Replace the URL with your deployed endpoint. The script creates the endpoint plist, associated-domain entitlement, and a project specification that embeds the Reporting target. It does not deploy, register an Apple domain, check ownership, verify server behavior, or send a test report. Generated configuration files are ignored by Git.

In Xcode, select your signing team for Reporting and enable Associated Domains for that extension's identifier. Validate its profile includes `classificationreport:YOUR-OWN-DOMAIN`. Build/run on an iPhone. The UI names the destination host; supply your service's privacy policy and revise the release disclosures before public distribution. The baseline privacy manifest describes the local default build and must be reviewed for your server-enabled product.

Confirm actual delivery with your server logs using a controlled number, then test cancellation, offline mode, receiver failures, and optional blocking. This extension deliberately does not write reports into the main app's history: returning a response does not establish successful network delivery, and iOS controls the reporting lifecycle.

To return to the local-only app, regenerate with `xcodegen generate --spec project.json` and reinstall. Previously exported or delivered reports and numbers blocked in iPhone settings have their own lifecycle.
