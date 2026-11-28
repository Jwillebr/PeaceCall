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

Still **not performed**: signing, installation, physical iPhone tests, and carrier coverage verification.

No carrier compatibility, spam-detection accuracy, report-delivery guarantee, App Store readiness, or Apple live-lookup approval has been established. Use the Mac build steps and device test checklist before distribution.
