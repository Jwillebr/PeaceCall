# Peace Call on Windows

You can run and develop this prototype entirely on your Windows laptop. Your wife's Mac is not needed for the steps below.

## Run the 40-call sample directly

Double-click **Run-40-Call-Simulation.cmd**. This runs the same decision model directly with the fictional demo list, protection enabled, and no personal overrides. Node.js is already installed on this laptop. The console displays the totals, and unique text/JSON files under `artifacts/40-call-runs/` contain all 40 decisions. Press a key to close the console afterward.

This path does not use browser automation or read/change your browser workspace. It lets Codex execute the model through its terminal tools while the browser's restriction on controlling local-file pages remains in place. It does not run the visible browser interface or the native iPhone extension. No real calls or external reports are sent.

## Start the simulator

1. If you downloaded the ZIP, choose **Extract All** first. Keep the extracted folders together.
2. Double-click **Start-PeaceCall.cmd** in the project folder. It opens `windows/index.html` in your default browser. You can also open that HTML file directly in Edge or Chrome.
3. Select **Load fictional demo**, review the list, and choose **Apply**.
4. Select **Run 40-call sample**. On a clean workspace with only the demo loaded, the result is **20 would block and 20 would ring**. These are fixed fictional inputs, not measured protection against real spam.
5. Under **My numbers**, add `2125550100`, choose **Allow in Peace Call**, and save. Run the sample again: the next 40 calls would all ring because your allow choice overrides the demo block. The counters are cumulative; use **Clear simulation history** to start a fresh run.

No installation, Node.js, package download, account, server, or subscription is required to run the simulator. Internet access is not required after you have the files. The page loads only local files and its content security policy disables network connections.

## What you can do

- Simulate individual calls, label matches, hidden caller IDs, and unrecognized numbers.
- Turn simulated protection off and compare decisions.
- Save personal block/label/allow choices, edit them, and remove them.
- Import and export reputation JSON in the native project's format. Imports need review before replacing the current list. Maximum: 50,000 rules and a 10 MB input file.
- Record private local reports, optionally create a personal block, and export/delete reports.
- Export and restore a snapshot containing rules, the imported list, and reports. Restoration replaces those three collections after review. iPhone snapshot restoration has not been implemented yet.
- Keep the latest 100 simulated call events; the screen displays the latest 12. Counters include all simulations since you cleared history. Personal choices display up to 200 rows; reports display the latest 100. Exports include all saved entries, with a 5,000-report limit.

The app starts with an empty list. It contains no real spam reputation database. It cannot determine that an unfamiliar caller is safe or that a displayed number is authentic.

## Storage and privacy

Rules and reports are stored under `peace-call-windows-v1` in the current browser's local storage. Storage is tied to the browser/profile and can behave differently for local files. Moving the folder, switching browsers, using private browsing, or clearing browser data can affect access. The source folder syncing through OneDrive does not provide a backup of the browser's local storage.

Use **Lists & data → Export rules & reports** for a portable JSON backup. This export contains private phone numbers and notes; choose where to keep/share it. Local browser storage is not encrypted by the application. No report is automatically submitted externally.

If storage is blocked, full, or unreadable, the simulator displays a warning and works in memory. It does not overwrite unreadable saved data. Export your current work before closing the tab; an unreadable-data recovery export is provided when applicable. If a second tab changes the same workspace, this tab becomes session-only to avoid overwriting that change. Export any work and reload.

## Development and tests on Windows

Files to edit:

- `windows/index.html`: application screens and controls.
- `windows/styles.css`: appearance and responsive layout.
- `windows/engine.js`: validation, rule precedence, matching, and synthetic sample.
- `windows/app.js`: browser storage, imports, exports, reports, and interaction.

Refresh the browser after an edit. No build step is needed. Automated tests use Node.js 22 or later. Node is already available in the laptop environment used to create this version.

Double-click **Test-PeaceCall.cmd**, or run from the project folder in PowerShell:

```powershell
node --test windows/tests/engine.test.cjs
```

Real-browser checks run Edge or Chrome headlessly with an isolated test profile; they do not use your normal browser history or saved workspace:

```powershell
node windows/tests/browser-smoke.cjs
```

If your browser is installed elsewhere, set its path for the test process:

```powershell
$env:PEACE_CALL_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node windows/tests/browser-smoke.cjs
```

The test creates desktop and narrow-width screenshots under `artifacts/`. Tests exercise the JavaScript model and interface, not the Swift code or an iPhone. Their model follows the native starter's core precedence and matching behavior. Windows imports use strict UTC timestamps with seconds, such as `2026-11-28T00:00:00Z`, and a conservative label length limit. Shared JSON does not make the two implementations automatically identical.

## Getting to a working iPhone app

This setup handles Windows development, local data work, and behavior simulation. **It does not install or activate an iPhone call blocker.** Apple's native call-blocking extension still needs to be compiled/signed using an Apple-supported macOS build environment and tested on a physical iPhone.

The [GitHub repository](https://github.com/Jwillebr/PeaceCall) includes a hosted Mac workflow operated from Windows. It passes the 15 Swift tests and optional reporting typecheck. A signed app and Call Directory extension have been archived, exported, verified, and uploaded successfully using encrypted GitHub signing/upload secrets. Your wife's Mac was not used; the builds use macOS in the cloud. Internal TestFlight assignment and installation still need to be completed. No reporting service has been configured. The native Swift starter remains in the full project; the smaller Windows ZIP contains the simulator and its tests.

References: [Apple's Xcode system requirements](https://developer.apple.com/xcode/system-requirements/) and [Apple's Call Directory documentation](https://developer.apple.com/documentation/callkit/identifying-and-blocking-calls).
