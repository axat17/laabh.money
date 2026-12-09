# Manual test checklist: Store alerts (needs real phones)

None of this could be run where it was written (no devices, no Xcode, no Android SDK). Native code is written but **uncompiled**: first step on each platform is to build. Expect small compile fixes.

## Build
1. Node 24+, `npm ci`, `npm run build:native` (runs `cap sync`; confirm `perkpilot-geofence` is listed in the output for both platforms and `git diff` on `android/capacitor.settings.gradle` / `ios/App/CapApp-SPM/Package.swift` is empty or trivial).
2. Android: `npx cap open android`, Gradle sync, run on a physical phone (emulators fake GPS poorly). iOS: `npx cap open ios`, set your Team, run on a physical iPhone. Resolve any Kotlin/Swift compile errors in `plugins/perkpilot-geofence/`.

## iPhone (iOS 16+)
1. Fresh install. More > Stores near me > Find stores near me. System asks "While Using". Allow. Stores appear. "Show map" works (needs internet).
2. More > Store alerts: switch is enabled. Save a store with "Save it where I am now" (pick Costco). Count shows 1 of 15.
3. Turn the switch on: the plain-words screen appears first. Tap "Agree and continue". iOS shows the "Always" prompt (may appear after a moment; if "Keep While Using" is chosen the page says to choose Always). Then the notification prompt. State becomes on, "Test alert now" appears.
4. "Test alert now": a notification arrives within seconds (also with the app in the background). Tap it: app opens to Which card for that store.
5. Real geofence: kill the app (swipe away). Walk or drive into a saved place (or Xcode > Debug > Simulate Location with a GPX file that moves into the 150 m circle). Expect "You're at <Store>" with the best card. Arriving again within 4 hours must NOT alert twice. Arriving 9pm-8am must NOT alert (default quiet hours); turn quiet hours off and repeat.
6. Settings > PerkPilot > Location > "While Using". Reopen the app, go to Store alerts: yellow note says location is blocked/needs Always. Restore it: note disappears when you return.
7. Turn the switch off. Settings > Privacy > Location Services shows no watching (the blue arrow stops); entering the place gives no alert.
8. Add 15 favourites: 16th is refused with the "most (15)" message.

## Android (10+, test on 13/14 and an older one if possible)
1. Fresh install. Near me flow as above (location "While using the app").
2. Store alerts: switch on. Disclosure screen, then location prompt, then **background location** (Android 11+ sends you to a Settings page: choose "Allow all the time", press back), then the notifications prompt (Android 13+). State becomes on.
3. "Test alert now" shows a notification in the channel "Store alerts". Tap: opens Which card (test with the app closed and open).
4. Geofence: kill the app, mock a location moving into a saved place (Developer options > mock location app, or a real walk). Expect one alert; none within 4 hours; none in quiet hours.
5. Reboot the phone with alerts on, do NOT open the app, enter a place: alert still arrives (BootReceiver re-registered). Same after an app update.
6. Settings > Apps > PerkPilot > Permissions: set Location to "Only while using" or revoke Notifications: the Store alerts page explains it on return.
7. Battery: with alerts on for a day, PerkPilot should show near-zero battery use.
8. Switch off: no alerts afterwards (`adb shell dumpsys location` shows no geofences for app.perkpilot).

## Expected limits (do not file as bugs)
- iOS and Android may delay or skip geofence events in low-power mode or poor GPS; this is stated in the app and the Small print.
- Alert text uses the cards as of the last time the wallet changed.
- Region events fire on ENTER only; standing inside a place when alerts are turned on does not alert.

## Store submission
- Use the review notes in docs/NATIVE-APPS.md ("Store alerts" > Review notes).
- Play: complete the Background location declaration + video before the release track; Data safety: no off-device location collection.
- Apple: attach the purpose string text; mention test steps 2-4 in review notes; privacy nutrition label: Location not collected (stays on device).
