# iOS and Android apps (Capacitor)

The apps wrap the same build as the website (`dist/`, `base: './'`) using [Capacitor](https://capacitorjs.com).
The website stays on GitHub Pages; the apps are extra.

What the apps add on top of the website:
- **Deadline reminders**: local notifications 7 days and 1 day before free money runs out, at 9:00 local time
  (same deadline rules as the calendar file; ticked credits are skipped; re-scheduled whenever the wallet changes). No server.
- **Stores near me** uses the phone's location permission (rounded to ~1 km, only when tapped).
- No service worker inside the app (files are bundled), so it works offline from the first launch.

App id: `app.perkpilot` · name: `PerkPilot` · config: `capacitor.config.ts` · projects: `android/`, `ios/` (committed).

**Rename (2026-12-09):** the app was called Laabh with id `money.laabh.app`. Everything now uses `app.perkpilot`:
`capacitor.config.ts` `appId`, Android `namespace` + `applicationId` (`android/app/build.gradle`), the Java package
(`android/app/src/main/java/app/perkpilot/MainActivity.java`), `strings.xml` (`package_name`, `custom_url_scheme`),
the reserved deep-link scheme `app.perkpilot://` (AndroidManifest intent filter, iOS `CFBundleURLSchemes`) and the iOS
`PRODUCT_BUNDLE_IDENTIFIER`. Nothing was published under the old id, so no store migration is needed. If you had an old
build installed, uninstall it first (a different id installs as a separate app). Saved cards from the old build's
`laabh.v1` storage key are migrated to `perkpilot.v1` automatically on first start.

## Requirements

| | Android | iOS |
|---|---|---|
| Computer | Windows, Mac or Linux | **Mac only** (Xcode) |
| Tools | Android Studio (latest), JDK 21 (bundled with Android Studio) | Xcode 26+ (App Store), an Apple ID |
| Node | **Node 24+** (the Capacitor 9 CLI needs it; the website build works on 22) | same |
| Store account | Google Play Console: **$25 one-time** | Apple Developer Program: **$99 / year** |

## Build

```bash
npm ci
npm run build:native     # vite build + cap sync (copies dist/ into android/ and ios/, updates plugins)
npx cap open android     # opens Android Studio
npx cap open ios         # opens Xcode (Mac)
```

To include sign-in in the app build, set the same two variables first:
`VITE_SUPABASE_URL=… VITE_SUPABASE_ANON_KEY=… npm run build:native`.

iOS uses Swift Package Manager (no CocoaPods needed). The first Xcode open resolves packages (needs internet).

Run on a device: Android Studio ▶ (USB debugging on) / Xcode ▶ (pick your iPhone; set your Team under
Signing & Capabilities).

## Icons and splash

1. Make a 1024×1024 PNG icon (no transparency for iOS) and a 2732×2732 splash (logo centred on white; `node scripts/gen-icons.cjs` already regenerates all native icons and splashes).
2. `npm i -D @capacitor/assets` then put them in `assets/icon.png` and `assets/splash.png` and run
   `npx capacitor-assets generate` — it writes every Android/iOS size.
3. Android notification icon: in Android Studio → `app/src/main/res` → New → Image Asset → **Notification Icons**, name
   `ic_stat_perkpilot` (white shape on transparent). It is referenced in `capacitor.config.ts`.

## Permissions (already added)

- Android `AndroidManifest.xml`: `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` (GPS not required),
  `POST_NOTIFICATIONS` (Android 13+ asks the person), plus a `app.perkpilot://` link filter (reserved).
- iOS `Info.plist`: `NSLocationWhenInUseUsageDescription` and the `app.perkpilot` URL scheme.
  Notification permission is requested at runtime.

Permission copy to use in the app (before the system prompt):
- **Reminders:** "Want a reminder before free money runs out? We'll nudge you 7 days and 1 day before — on this phone only."
- **Location:** "Find stores near you and the best card for each. Your rough location (about 1 km) is sent to
  OpenStreetMap only when you tap, and never saved."

## Sign-in inside the app

Email + password works directly in the app. The **confirm-email** and **reset-password** links open the website
(`https://perkpilot.app/#/account/...`) because the app has no web address. After confirming or resetting there, the person
signs in inside the app with their password. No deep links are required.

## Release: Google Play

1. Android Studio → Build → **Generate Signed App Bundle** → create an upload keystore (store it and its passwords safely —
   losing it means you cannot update the app) → `release` → `.aab`.
2. Bump `versionCode` / `versionName` in `android/app/build.gradle` for every release.
3. <https://play.google.com/console> → Create app → fill **Store listing** (short + full description, screenshots
   phone 1080×1920+, 512×512 icon, 1024×500 feature graphic), **Content rating**, **Data safety**:
   - Data collected: *Email address* (only if the person creates an account; for account management) and
     *Approximate location* (not collected — processed on device and sent rounded to OpenStreetMap only on tap; not stored).
   - No data shared for advertising; data encrypted in transit; people can delete their account in the app.
   - Privacy policy URL: `https://perkpilot.app/#/privacy`.
4. Testing → Internal testing → upload the `.aab` → add testers → then Production. New personal developer accounts
   must run a **closed test with 12+ testers for 14 days** before production access.

## Release: Apple App Store (Mac)

1. Enroll at <https://developer.apple.com/programs/> ($99/year).
2. In Xcode: select the **App** target → Signing & Capabilities → Team = your team, Bundle Identifier `app.perkpilot`.
   Add the **Push Notifications** capability only if you later add remote push (local notifications don't need it).
3. Bump **Version** and **Build** → Product → **Archive** → Distribute App → App Store Connect → Upload.
4. <https://appstoreconnect.apple.com> → My Apps → + New App (bundle id `app.perkpilot`, SKU `perkpilot`) →
   screenshots (6.9" and 6.5" iPhone, 13" iPad if supported), description, keywords, support URL, privacy policy URL,
   **App Privacy**: Contact info → Email (linked to the user, for app functionality, only with an account);
   Location → Coarse (not linked, not used for tracking, not stored).
5. Submit for review.

**Apple guideline 4.2 (minimum functionality):** apps that are "just a website in a wrapper" get rejected. In the review
notes, point out the native features: local deadline reminders scheduled on the device, location-based "stores near me",
offline use with bundled data, and account sync. Make sure the app never shows web-only UI (e.g. "install this app",
browser links to the store pages). Sign in with Apple is **not** required because we offer no third-party/social login
(guideline 4.8 applies only to third-party login services).

Account deletion is required by both stores for apps with accounts — it's built in (`deleteAccount()`).

## Costs summary

- Google Play: $25 once. Apple: $99/year. Supabase free tier and OpenStreetMap: $0.
- A Mac is required for iOS builds (or a cloud Mac / CI such as GitHub Actions `macos` runners — free minutes are limited for private repos, free for public ones).

## Store alerts (favourite-store geofences)

Opt-in feature, apps only (see docs/NEARBY-V2.md). Local plugin: `plugins/perkpilot-geofence` (`PerkPilotGeofence` in JS), listed in `package.json` as `file:plugins/perkpilot-geofence`.
After `npm i` / `npm run build:native`, `cap sync` links it into Android (`capacitor.settings.gradle`) and iOS (`CapApp-SPM/Package.swift`); those generated files are committed (hand-edited to match what `cap sync` writes, since it was not run on this machine's Node 22).

- Android permissions: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `POST_NOTIFICATIONS` (app manifest); `RECEIVE_BOOT_COMPLETED` + receivers (plugin manifest, re-registers geofences after reboot/update). Notification channel `store_alerts`.
- iOS: `NSLocationAlwaysAndWhenInUseUsageDescription` + existing `NSLocationWhenInUseUsageDescription`. No `UIBackgroundModes`: region monitoring wakes the app without the "location" background mode. Max 20 monitored regions (we cap at 15).
- Consent order: switch on, our own plain-words screen (Play "prominent disclosure"), "while using" prompt, "Always" prompt, notifications prompt. Revoked permission is re-checked when the app returns to the foreground and explained on the Store alerts page.

### Review notes (paste into App Store Connect / Play Console)

**Apple (App Review notes):** "PerkPilot shows which credit card to use at a store. The optional Store alerts feature uses Always location only to notice when the user arrives at stores the user personally saved (max 15). It is off by default; the user turns it on in Settings > Store alerts after a screen explaining what, why and how to turn it off, then iOS asks for permission. It uses region monitoring (CLCircularRegion, 150 m) only. No location history is created and nothing is sent off the device. To test: open More > Store alerts, save a store with 'Save it where I am now', turn on Store alerts, use 'Test alert now'." Provide the purpose string text above. Mention a demo path that needs no account.

**Google Play:** Declare "Background location access" in Play Console > App content. Core-functionality justification: "Notifies the user when they arrive at stores they chose, with the best card to use. User-initiated, opt-in, limited to user-chosen places, geofencing only (no continuous tracking)." The prominent disclosure is the "Alert me at my favourite stores?" screen (shown before the system permission prompt; text in `src/pages/AlertsPage.tsx`). Upload a short screen recording showing: switch, disclosure, permission, test alert, turning it off. Data safety form: location (approximate/precise) "collected: No" for off-device (processed on device only); privacy policy URL = the Privacy page.
