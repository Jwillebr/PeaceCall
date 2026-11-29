# Verizon protection without a paid screening subscription

The user has a Verizon unlimited plan and has declined paid screening. Verizon's support documentation describes an included Call Filter tier on eligible compatible lines. The exact plan tier, personal/business status, and controls available on this line have not been inspected.

## Check the included controls

In the My Verizon app:

1. Open **Mobile → Manage devices** and select the iPhone's line.
2. Open **Settings & preferences → Call Filter → Settings**.
3. Check whether **Auto-block spam calls by risk level** is on.
4. Look for blocked-call handling: **Voicemail** or **Terminate**. Verizon documents Terminate as the alternative to forwarding filtered calls to voicemail.
5. Confirm the desired setting before saving. Keep the current risk threshold for an initial comparison so a routing change is not confused with a more aggressive classifier. More aggressive thresholds can also affect wanted calls.

The website offers a similar path: sign in as Account Owner/Manager, choose the line under Devices, then **Manage device → Settings & Preferences → Call Filter → Settings**. An actual line may show different controls or eligibility. No settings have been changed by Peace Call or this guide.

Use the included/free tier. A Plus upgrade, paid protection bundle, or trial is not part of the user's requirement. If the expected control is missing, inspect the actual line's UI or ask Verizon about the included feature instead of assuming a paid upgrade is necessary. Do not collect account passwords or one-time codes in project files or chat.

## What this establishes

Verizon's filtering uses its analytics and reputation data; it does not require the user to enter every spam number. Its FAQ states that filtered calls go to voicemail by default unless the handling setting is changed. Termination is the relevant documented network option to investigate for unwanted voicemail. Availability and effectiveness on this specific line are still unverified. Calls Verizon fails to classify may still get through, and filtering can misclassify wanted calls.

These are Verizon features. Peace Call has no verified API to operate those controls, read Verizon's reputation database, or retrieve the carrier's private call logs. A custom iPhone application does not acquire those capabilities by using the same carrier or plan.

The current Peace Call build still lacks an automatic reputation feed. The no-subscription app-development path depends on finding legally usable and sufficiently trustworthy data, then implementing and evaluating automatic updates. It cannot be represented as live voicemail-script screening.

## Official sources checked November 28, 2026

- [Verizon Call Filter FAQ: free tier, eligibility, and blocked-call handling](https://www.verizon.com/support/call-filter-faqs/)
- [My Verizon app: risk settings and Voicemail/Terminate selection](https://www.verizon.com/support/knowledge-base-233804/)
- [My Verizon website: Call Filter management](https://www.verizon.com/support/knowledge-base-229285/)
