# Cookie and Storage Notice

**Effective date:** December 9, 2026

This notice explains how PerkPilot (https://perkpilot.app and the PerkPilot mobile apps, the "Service") uses cookies and similar storage on your device. It is part of our [Privacy Policy](PRIVACY.md).

## 1. Summary

- PerkPilot does **not** use tracking, advertising or analytics cookies, and does not load third-party trackers.
- PerkPilot stores a small amount of data in your browser's **local storage** (or the app's storage on your phone). This storage is **strictly necessary** to provide features you ask for, so no consent banner is shown.
- Data in local storage stays on your device. It is not sent to us automatically, except for wallet data you choose to sync with an optional account.

## 2. What we store on your device

| Item | Type | Purpose | Set when | How long it lasts |
|---|---|---|---|---|
| Wallet (`perkpilot.v1`) | Local storage | Remembers the cards you selected, card-opening months, benefits you ticked and settings | When you use the Service | Until you clear it or clear browser/app data |
| Theme preference | Local storage | Remembers light or dark mode | When you choose a theme | Until you clear it |
| Tool preferences (for example, calculator inputs) | Local storage | Remembers values you entered in tools | When you use a tool | Until you clear it |
| Sync state (only with an account) | Local storage | Keeps track of changes not yet synced, so sync works offline | When you sign in | Until you sign out or clear data |
| Supabase sign-in session (only with an account) | Local storage | Keeps you signed in securely; contains a session token issued by Supabase Auth | When you sign in | Until you sign out or the session expires |

The exact key names may change as the Service is updated, but any new item will be strictly necessary for a feature you use. We do not use local storage to track you.

## 3. Third parties

- **The website host (GitHub Pages or Cloudflare Pages)**, does not set tracking cookies through PerkPilot (its optional Web Analytics is cookieless), but it may log technical data such as IP addresses when it serves pages (see the [Privacy Policy](PRIVACY.md)).
- **Supabase** (only if you sign in) stores your session in your device's local storage as described above.
- **OpenStreetMap Overpass API** (only if you tap "Stores near me") is asked through our Supabase relay (or directly from your device if the relay is down); PerkPilot does not set any cookies for it.
- **OpenFreeMap** (only if you tap "Show map") receives direct requests for map tiles from your device, with your IP address. PerkPilot sets no cookies for it and the map software does not store anything about you.
- **Card issuers' image servers** (unless you switch off **More, Show real card pictures**) receive a direct request from your browser for each card picture shown, with your IP address and browser details. PerkPilot sets no cookies for these requests and sends no information about your wallet; the issuer's own cookie and privacy policies apply to its servers. We do not cache these pictures on your device.
- **Store alerts (apps only)** keep your switch, quiet hours and the times of recent alerts in the app's private storage on your phone (and your favourite stores with your saved cards). They are strictly necessary for the feature you turned on and are never sent anywhere.

If you follow a link to another website, such as a card issuer's site, that site may use its own cookies under its own policies.

## 4. Your choices

You can delete everything PerkPilot stores on your device at any time by clearing your browser's site data for perkpilot.app, or by clearing the app's data or uninstalling the app. Signing out removes your sign-in session. Note that clearing data also erases a wallet that is not backed up or synced.

## 5. Do Not Track and Global Privacy Control

Because PerkPilot does not track you, there is nothing for Do Not Track or Global Privacy Control signals to turn off.

## 6. Contact

Questions: **[CONTACT EMAIL — to be filled in by the owner]**, or the in-app “Tell us” form.
