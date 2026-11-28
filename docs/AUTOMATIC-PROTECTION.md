# Automatic protection: product scope and feasibility

The product goal is fewer unwanted rings and unwanted voicemails without requiring people to add numbers one by one. The installed TestFlight build proves the native extension and delivery pipeline; it does not yet meet that product goal. A maintained reputation source and an appropriate path to call/voicemail evidence are missing.

## Required behavior

- Identify known unwanted callers automatically through maintained, licensed reputation intelligence. End users should not need to build or import their own spam database.
- Recognize repeated campaign scripts despite rotating or spoofed caller IDs, where the selected call path actually provides audio/transcripts.
- Apply personal exclusions before campaign actions. A partial number must never be guessed or blocked.
- Preserve uncertainty: repeated wording is evidence of a campaign, not proof that every message is unwanted or that the displayed number's owner placed it. Legitimate appointment reminders and other consented automated messages can repeat too.
- Keep unverified reports as private observations. Do not turn a person's suspected-number list into a public block list, infer a calibrated spam probability from a user label, or automatically submit allegations externally.
- Measure reduction in unwanted rings and unwanted voicemail, alongside false blocks and screening delay, rather than presenting installed-list counts as protection effectiveness.

## Platform boundary

Apple's Call Directory extension loads number-based lists; it is not called with the audio of each incoming call. Live Caller ID Lookup adds fresh server-backed number decisions using Apple's privacy-preserving lookup protocol, not access to the call's spoken content. It requires a maintained service and Apple's endpoint validation.

Apple's developer support states that a third-party app cannot intercept the Phone app's native cellular call audio before answering. These extensions do not expose a continuous stream of native voicemail audio or transcripts for a campaign classifier. A transcript explicitly shared by a person is useful for analysis, but that import alone is not automatic protection from the next unknown number. Do not claim a public API exists without verifying it against the shipping SDK.

Apple also documents that a blocked number can still leave voicemail. Accordingly, successful iPhone call-list matching does not prove suppression of carrier voicemail. Voicemail handling must be tested separately for the chosen carrier and call route.

## Two different implementation paths

| Path | What it can deliver | What it cannot promise |
| --- | --- | --- |
| Native caller reputation | Automatic number matching against a provider-fed list; later Live Caller ID Lookup after server onboarding | Classification of a new number by listening to its script; elimination of carrier voicemail; perfect identification of spoofed numbers |
| Service-side call screening | Receive calls at a controlled screening endpoint, obtain a caller's reason/audio, match campaigns, and decide whether to connect or retain a message | Universal forwarding/voicemail behavior on all plans; zero false positives; detection before any speech has been received; operation without infrastructure and service costs |

For service-side screening, evaluate a test number before changing anyone's existing service. Calls must reach the screening endpoint before the user's phone/mailbox for pre-ring campaign detection. Conditional forwarding of unanswered calls can support voicemail filtering but does not prevent the original ring. Unconditional forwarding of the existing number introduces carrier eligibility/cost constraints and a routing-loop risk if accepted calls are simply dialed back to that same forwarded number. A separately addressed app/VoIP delivery route or other verified carrier arrangement would be required. Do not enable forwarding until that complete route has been tested.

Streaming caller speech for classification requires an answered screening interaction. A network-level reject based on an existing reputation lookup is a different operation. Do not describe a service that has already answered and listened as rejecting the call before answer. Spam voicemail suppression also requires control over the relevant mailbox; routing a call through a service does not automatically eliminate every carrier voicemail path.

Provider-specific carrier support, caller disclosure, recording/transcription handling, retention/deletion, recurring costs, availability/failure behavior, and delivery of legitimate calls remain design decisions. The user has not yet selected a screening provider, authorized a subscription, or authorized any forwarding change. No account or routing change has been made.

## Campaign evidence and decision policy

The real example supplied by the user is kept locally in the ignored `artifacts/private-cases/` directory. Its numbers, names, and observations are not in this public document or a reputation feed. It includes five unverified candidate numbers, a reported four-message pattern, a personal exclusion, and an obscured unresolved number. Exact transcripts, recordings, message durations, and per-message mappings were not supplied; no actual similarity classification has been performed.

Once representative, consented samples are available, test transcript similarity while preserving meaningful details such as negation, caller intent, callback instructions, and opt-out language. Compare both legitimate repeated notifications and unwanted campaigns. Duration, area code, a shared first name, or a single report must not establish an automatic block by itself. Distinguish exact shared callback destinations from untrusted displayed caller IDs.

Campaign evidence must include provenance, sample count, decision reason, timestamps/expiry, exclusions, and a correction route. Evaluate matching on held-out wording and legitimate lookalikes, not only the same examples used to define a campaign. Avoid a numeric probability unless the classifier has been calibrated and evaluated on representative data.

## Work that depends on the user's next answers

1. Establish the current carrier/plan, whether changing call routing is acceptable, and a budget before selecting a paid service.
2. If staying with native cellular calls, select a reputation-data source and build an automatic update path; label the remaining audio/voicemail limitations clearly. Do not present a transcript importer as a solution to automatic native screening.
3. If service-side screening is acceptable, prepare a concrete call flow and cost estimate using a test number, then test legitimate delivery, false blocks, and mailbox routing before touching the user's primary number.
4. Obtain representative voicemail text/audio through an authorized path and build/evaluate campaign matching. The provided summary alone cannot establish script fingerprints.
5. Release another iPhone build only when a working, connected protection feature is available. A renamed manual-list screen or another synthetic demo would not meet this requirement.

## Primary references reviewed November 28, 2026

- [Apple: native cellular-call interception is unavailable](https://developer.apple.com/forums/thread/835552)
- [Apple: identifying and blocking calls](https://developer.apple.com/documentation/callkit/identifying-and-blocking-calls)
- [Apple: Live Caller ID Lookup requirements](https://developer.apple.com/documentation/identitylookup/getting-up-to-date-calling-and-blocking-information-for-your-app)
- [Apple: blocked numbers can still leave voicemail](https://support.apple.com/en-gw/111104)
- [Twilio: service-side audio streams](https://www.twilio.com/docs/voice/media-streams)
- [Twilio: rejecting an incoming call before answer](https://www.twilio.com/docs/voice/twiml/reject)
