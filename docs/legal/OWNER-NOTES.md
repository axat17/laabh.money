# Owner notes on the legal documents

**These notes are not legal advice.** The documents in this folder are templates drafted to match how PerkPilot works as of December 9, 2026. They have not been reviewed by a lawyer.

## 1. Placeholders to fill in before publishing

| Placeholder | Where | What to put |
|---|---|---|
| `[STATE — to be filled in by the owner]` / `[STATE]` | TERMS.md sections 17 and 18 | The U.S. state whose law should govern (usually the state where the owner lives) |
| `[CONTACT EMAIL — to be filled in by the owner]` | TERMS.md 20, PRIVACY.md 15, COOKIES.md 6 | A monitored email address for privacy, account and security requests (a dedicated address such as privacy@perkpilot.app is a good idea) |
| Email provider | PRIVACY.md sections 4 and 7 | Confirm which SMTP provider is configured in Supabase (Resend is assumed) and update the name and link |

Search for `[` in this folder to find them all.

## 2. Keep the documents accurate

Update PRIVACY.md and COOKIES.md (and the "Last updated" date) **before** shipping any change that affects data, for example: adding Google/Apple sign-in (described as planned in docs/V4-PLAN.md but not covered here: the policy currently describes email + password only), adding a new provider, analytics, crash reporting, push notifications, or storing new fields. Update OPEN-SOURCE.md when dependencies change (e.g. shadcn/ui, Radix or Tailwind).

Note: backup links put the encoded wallet in the `?w=` query parameter, so it reaches GitHub Pages' server logs. The Privacy Policy says so. Moving it into the URL fragment (`#`) would keep it off the server; if you change that, update PRIVACY.md section 3 and the GitHub row in section 7.

## 3. Recommendation

Before a wide launch or app-store release, have a licensed attorney review these documents, in particular: the governing-law and dispute clauses, the liability cap, the age requirements, and state privacy-law obligations.

## 4. Visa and employment questions

If you have questions about whether running a free, non-commercial project is consistent with your visa or immigration status or your employment agreement, consult a qualified immigration attorney (and, for employment terms, your employer's policies or an employment attorney). These documents do not address those questions.

## 5. App-store requirements these documents help cover

- **Privacy policy URL** (Apple App Store and Google Play): publish PRIVACY.md at a stable public URL (e.g. https://perkpilot.app/privacy) and enter it in App Store Connect and the Play Console.
- **In-app account deletion** (Apple guideline 5.1.1(v); Google Play account-deletion policy): the app offers "Delete my account" in-app. Google Play also requires a **web link** where users can request deletion; point it to the Privacy Policy's deletion section or the contact email.
- **Apple privacy "nutrition label" and Google Play Data safety form**: fill them in consistently with PRIVACY.md (email address and user content/app data linked to the user for app functionality only; approximate location sent to a third party only on request and not stored by PerkPilot; no tracking; no data sold).
- **Location permission text**: the iOS `NSLocationWhenInUseUsageDescription` and Android permission rationale should match PRIVACY.md section 5.
- **Terms of Service / EULA**: TERMS.md can be linked as a custom EULA, or Apple's standard EULA can be used.
