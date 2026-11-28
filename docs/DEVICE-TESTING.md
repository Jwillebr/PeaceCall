# Physical iPhone verification

Not yet executed. Record iPhone model, iOS build, app commit/version, country, carrier, plan type, SIM/eSIM, Wi-Fi Calling state, and any other active blocking services for each run. Use a second phone with a number you control.

## Core behavior

1. Install with matching App Groups and a clean data container. Confirm the list starts empty and does not claim to have blocked any calls.
2. Leave the extension disabled. Save a block rule. Confirm the app asks you to enable it instead of claiming active protection.
3. Enable the extension and refresh. Place a call from the controlled blocked number. Verify iOS's treatment, including voicemail behavior, without assuming identical behavior on all networks.
4. Close the app and repeat. Restart the iPhone, unlock it once, and repeat. Separately record pre-unlock behavior; do not claim protection before first unlock based on the file-protection setting.
5. Replace the block rule with a label rule. Refresh. Verify the next call can ring and that iOS displays the label where applicable. Contacts can take priority over app identification.
6. Import the fictional example and confirm both counts and source. Add a personal allow rule for an imported block and verify Peace Call no longer blocks it. Remove the allow rule and verify the imported block returns.
7. Remove the imported list and refresh. Confirm old entries disappear. Repeat several block/remove cycles to exercise incremental updates.
8. Try malformed JSON, duplicate normalized numbers, short codes, extension numbers, oversized files, and an unknown schema version. Confirm the previous saved list remains intact.
9. Record an unwanted call without the block toggle. Confirm it does not create a rule. Repeat with the toggle. Export and inspect the JSON. Delete a report and confirm blocking choices remain.
10. Disable the extension while the app is backgrounded and return. Verify the dashboard updates. Force a reload failure in development and confirm saved edits remain, failure is visible, and Refresh retries. Simulate an unreadable/corrupt snapshot and confirm it is not overwritten with an empty list.
11. Check VoiceOver labels, larger text sizes, light/dark mode, all forms, the import review, and the report export sheet. No setup should require microphone or contacts permission.

## Coverage matrix

Repeat blocking, labels, removals, and app-closed behavior across the actual networks supported at launch. Include U.S. and Canadian carriers/MVNOs, prepaid/postpaid, physical SIM/eSIM, dual SIM with each line receiving calls, roaming where available, and Wi-Fi Calling on/off. A carrier-independent API does not constitute a completed carrier test matrix.

Keep results as pass/fail with evidence; do not mark untested combinations as supported. Hidden/spoofed/new numbers and third-party app calls are separate limitations, not proof that known-number matching works incorrectly.

## Optional reporting

After configuring the receiver and associated domain, enable Peace Call under the available SMS/Call Reporting setting. From Phone Recents, invoke Report on a controlled call. Test cancel, no consent, consent with report only, and consent with block. Confirm actual receiver delivery and system block-list behavior on the device. Test offline/server failure and inspect retry behavior before defining delivery guarantees. Do not display a successful server-report count based only on returning a classification response.
