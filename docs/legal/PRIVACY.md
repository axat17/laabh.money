# Privacy Policy

**Effective date:** December 9, 2026
**Last updated:** December 9, 2026

> ## The short version
>
> - **No ads. No tracking. No selling.** We do not use ads, trackers or tracking cookies. If we count visits at all, we use cookieless, aggregate Cloudflare Web Analytics, and never when your browser asks not to be tracked. We never sell or share your info.
> - **No account? Your cards stay on your device.** What you pick is saved in your browser or app. We can't see it.
> - **Account is optional.** If you make one, we keep your email, a scrambled form of your password (we never see the real one), and your card list so it can sync.
> - **You can delete it.** Tap "Delete my account" in the app. Your account and saved cards are erased.
> - **"Stores near me" is optional.** Only when you tap it, we send a rough location (about 1 km) to our own small relay (a Supabase function), which asks OpenStreetMap to find shops. The relay doesn't store or log it; it only keeps the answer for a day, by area.
> - **The map is optional too.** Only when you tap "Show map", your device downloads map pictures from OpenFreeMap. They see your internet address and which map areas you look at, not your cards.
> - **Store alerts (apps only) stay on your phone.** The stores you save as favourites, and the background location check that makes alerts work, never leave your phone. We keep no location history and send none anywhere. (If you sign in and sync, only the stores you chose are synced, never your location.)
> - **Never type your card number or bank password here.** We will never ask for them.
>
> The rest of this page explains the details.

---

## 1. Who we are

PerkPilot ("we", "us", "our") is a free, non-commercial website at https://perkpilot.app and related iOS and Android apps (the "Service"). It helps people in the United States get more out of the credit cards they already have. PerkPilot is run by one individual as a personal learning project. It has never been monetized: there are no ads, paid features, affiliate links, donations or sponsorships.

This Privacy Policy explains what information the Service handles, why, where it is kept, for how long, and the choices and rights you have. It should be read together with our [Terms of Service](TERMS.md) and [Cookie and Storage Notice](COOKIES.md).

## 2. What we do not do

- We do **not** use advertising, tracking pixels, fingerprinting or session-recording tools. The only visit counting we may use is Cloudflare Web Analytics: no cookies, no cross-site tracking, aggregate numbers only, and it is not loaded at all when your browser sends Do Not Track or Global Privacy Control.
- We do **not** use cookies for tracking or advertising.
- We do **not** sell, rent or "share" (as that term is used in California law for cross-context behavioral advertising) personal information, and we have not done so.
- We do **not** use affiliate or referral links or receive payment from banks or card issuers.
- We do **not** ask for or collect card numbers, bank account numbers, bank logins, transactions or spending amounts.
- We do **not** use your information for automated decisions that have legal or similarly significant effects.

## 3. Using PerkPilot without an account

You can use all core features without an account.

- **Wallet data on your device.** The cards you select, the month you opened them, the benefits you tick off, and your settings (for example, theme) are stored in your browser's local storage, or in the app's storage on your phone. This data stays on your device. It is not sent to us.
- **Backup links and files.** You can create a backup link or download a backup file. These contain your wallet data and are created and kept by you. A backup link holds your wallet data in encoded (not encrypted) form inside the web address. When you open the link, your browser reads the data and saves it on your device; we do not store it. New backup links keep the data after the “#” in the web address, which browsers do not send to our website host; it may still appear in your browser history. (Older links that put the data before the “#” are still accepted, and in that case the data may appear in the host's technical logs.) Anyone who has your link or file can see which cards you have, so share them only with people you trust.
- **Card applications on your device.** The cards you log in Card applications, with their dates, outcomes, notes and the months you pick for yearly fee reminders, are stored only in your browser's or app's local storage. They are not sent to us, and are not part of backup links, backup files or account sync.
- **Due dates on your device.** The credit limits, balances, statement days and due days you type into Due dates are stored only in your browser's or app's local storage. They are not sent to us, and are not part of backup links, backup files or account sync.
- **Budget on your device.** The monthly budget, categories and spending you type into Budget are stored only in your browser's or app's local storage. They are not sent to us, and are not part of backup links, backup files or account sync.
- **Savings goals and net worth on your device.** The goals, amounts, dates and the lists of what you own and owe that you type into Savings goals and Net worth are stored only in your browser's or app's local storage. They are not sent to us, and are not part of backup links, backup files or account sync.
- **Reminders.** Calendar reminders (calendar files) are created on your device. In the mobile apps, reminders use your phone's local notifications. Nothing about them is sent to us.
- **Clearing data.** If you clear your browser or app data, your wallet is erased from that device. We cannot recover it.

## 4. Optional account

If you choose to create an account, we use **Supabase** (a database and authentication provider) to store the following:

| Information | Why we use it | Where it is stored | How long we keep it | How to delete it |
|---|---|---|---|---|
| Email address | To identify your account, verify your email, let you sign in and reset your password | Supabase (authentication service) | Until you delete your account | "Delete my account" in the app |
| Password hash (bcrypt) | To check your password when you sign in. We never see or store your actual password. | Supabase (authentication service) | Until you delete your account | "Delete my account" in the app |
| Two-factor authentication settings (only if you turn it on) | To protect your account with an authenticator-app code | Supabase (authentication service) | Until you turn it off or delete your account | Turn off in the app, or delete your account |
| Account timestamps (for example, when the account was created, last signed in, email confirmed) | Normal operation and security of the account | Supabase (authentication service) | Until you delete your account | "Delete my account" in the app |
| Wallet data (which cards you have, card-opening month, benefits you ticked, settings) | To sync your wallet across your devices | Supabase (database), in a row that other users cannot access. The operator, as administrator of the database, can technically access stored data, but only does so to run, secure or fix the Service or to comply with law, and does not use it for any other purpose | Until you change it or delete your account | Edit in the app, or "Delete my account" |
| Sign-in session token | To keep you signed in on your device | Your device's local storage | Until you sign out or it expires | Sign out, or clear browser/app data |
| Technical request data (such as IP address, request time and browser user agent) | Processed by Supabase as part of operating and securing its service (for example, rate limiting and abuse prevention) | Supabase systems | According to Supabase's policies | Not controlled by us; see Supabase's privacy policy |

**Emails.** We send email only to verify your email address and to reset your password (and other messages strictly required for account security). Emails are delivered through an email delivery provider configured for the Service (for example, Resend). We do not send marketing email.

**Account deletion.** You can delete your account at any time from within the Service. Deletion removes your account and your wallet data from our database immediately. Our providers may retain backup copies for a limited period under their own backup and retention policies (for Supabase, see its documentation and privacy policy), after which they are overwritten or deleted. Deleting your account does not erase the copy of your wallet stored on your device; you can clear that by clearing browser or app data.

## 4A. Searching for a store or restaurant

The search runs on your device. To cover small local places, your device downloads a list file from our own website that covers names starting with the letters you typed (for example, every name starting with "ani"). Our web host can see which file was requested, like any page on a website, but not the full name you typed. The search text is not sent to any other company. The list itself is open data from the Overture Maps Foundation, stored on our site.

## 5. "Stores near me" (optional location feature)

This feature runs **only when you tap it** and, where required, after your browser or phone asks for your permission.

- Your device's location is **rounded to about 1 kilometer** (about 0.6 miles) on your device before anything is sent.
- The rounded location is sent from your device to a small relay function we run on **Supabase**, which asks the public **OpenStreetMap Overpass API** for nearby shops and places and returns the answer. The relay receives your IP address as any web server does, but we do not store or log your location. It keeps the shop list for that rounded area in memory for up to a day so repeat lookups are fast. If the relay is unavailable, your device asks the Overpass API directly, and the Overpass server then receives the request along with your IP address.
- **We do not store your location.** Results are kept only in memory on your device while you use the page.
- The Overpass API and OpenStreetMap have their own privacy policies (linked in Section 7).

**Map (optional).** The map loads only when you tap "Show map". Your device then requests map tiles directly from **OpenFreeMap** (tiles.openfreemap.org), which receives your IP address and the coordinates of the tiles you view (a map area, not your exact position; the rounded position and the stores are drawn on your device and are never sent to the tile host). Before you tap, no map host is contacted.

You can deny or revoke location permission at any time in your browser or phone settings. The rest of the Service works without it.

### 5A. Favourite stores and Store alerts (optional, iPhone and Android apps)

- You can save up to **15 favourite stores**. For each we keep the store name and the place you chose, **rounded to about 100 meters**, plus a 150 m alert radius. These are saved **on your device**, like your cards.
- If you turn on **Store alerts**, your phone's operating system (Apple Core Location or Google Play services) watches only those saved places, **even when the app is closed**, and tells the app when you arrive at one. The app then shows a notice on your phone with your best card for that store. This needs "Always" (background) location permission, which the app asks for only after you turn alerts on and read a plain-words screen. You can turn alerts off at any time in the app (this removes every watched place from the phone) or in your phone settings.
- **Your background location and the saved places stay on your device.** No location history is created, and none is sent to us or anyone else. The alert text is built on your phone from your saved cards; no network request is made for it.
- If you sign in and choose to sync, **only the chosen store points** (name, rounded place, radius) are synced with your account, like your cards. Your actual location is never synced. Favourite stores are not included in "secret links".
- Alerts are best effort (see the [Small print](DISCLAIMER.md)).

## 6. Card data and website monitoring

The credit card information in the Service is compiled from public sources. Once a day, an automated job run on GitHub's infrastructure checks a limited number of public card-issuer web pages and public news feeds for changes. It respects robots.txt rules, identifies itself with an honest user-agent, and limits its request rate. This process does not involve any visitor or user information.

## 6A. Card pictures (optional, on by default)

To help you recognise your cards, the Service shows each card's picture. The picture is loaded directly by your browser from the card issuer's own website or image server (for example an American Express, Chase or Capital One image address). That server therefore sees your IP address and browser details (such as your browser type and the page that asked, which we ask your browser not to send), as with any image on the web, and the issuer's own privacy policy applies to what it logs. **Nothing about your wallet, your cards or you is sent**: the request is only for the picture of a card the Service is showing. The pictures and the marks in them belong to their issuers; we do not copy or host them. You can switch this off at any time under **More, Show real card pictures**: when it is off, your browser makes no picture requests at all and generated illustrations are shown instead.

## 7. Service providers

We use the following providers to operate the Service. They process information on our behalf or as independent operators of their own services, under their own terms and privacy policies.

| Provider | What it does for PerkPilot | Information involved | Privacy policy |
|---|---|---|---|
| Website host (GitHub Pages or Cloudflare Pages) and Cloudflare Web Analytics | Hosts the website; if enabled, counts visits without cookies | Like any web host, GitHub or Cloudflare may log technical data such as your IP address and the requested web address when you load the website. Cloudflare Web Analytics, if enabled, uses no cookies, does not track you across sites and is not loaded when your browser sends Do Not Track or Global Privacy Control | https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement and https://www.cloudflare.com/privacypolicy/ |
| Supabase | Authentication and database for optional accounts | Email, password hash, account timestamps, 2FA settings, wallet data; technical request data | https://supabase.com/privacy |
| Email delivery provider (for example, Resend) | Sends verification and password-reset emails | Your email address and the email content | https://resend.com/legal/privacy-policy (if Resend is used) |
| OpenStreetMap Overpass API | Finds nearby places, only when you tap "Stores near me" | Rounded location (about 1 km) and your IP address | https://osmfoundation.org/wiki/Privacy_Policy and the policy of the Overpass server operator |
| OpenFreeMap (map tiles) | Draws the map, only when you tap "Show map" | Your IP address and the map tiles you view | https://openfreemap.org (see its privacy statement) |
| Apple App Store / Google Play (mobile apps only) | Distributes the mobile apps | Handled by Apple or Google under their own policies when you download the app | https://www.apple.com/legal/privacy/ and https://policies.google.com/privacy |

If you open a link from PerkPilot to a card issuer's or other third-party website, that website's own privacy policy applies. Messages sent through the in-app “Tell us” form are stored without your name, email or IP address.

## 8. Legal bases (for visitors outside the United States)

The Service is designed for people in the United States. If laws such as the EU or UK General Data Protection Regulation (GDPR) apply to you, we rely on the following legal bases: **performance of a contract** (providing your account and sync when you request them); **consent** (the location feature, which you can withdraw at any time through your device settings); and **legitimate interests** (keeping the Service secure and working, for example through our hosting and authentication providers' security logs).

## 9. How long we keep information

- **Device-only data:** stays on your device until you clear it.
- **Account data:** kept until you delete your account, then removed from our database immediately; provider backups may persist for a limited period as described in Section 4.
- **Location for "Stores near me":** not received or stored by us.
- We may keep information for longer only if required by law.

## 10. Security

We use reasonable measures designed to protect information, including:

- **HTTPS** encryption for the website and for connections to Supabase, the Overpass API and the map tile host;
- **Row-level security** in the database, so that each signed-in user can read and change only their own wallet row;
- **bcrypt password hashing** handled by Supabase Auth; we never see or store your password in readable form;
- **Email verification** and optional **authenticator-app two-factor authentication**;
- **Data minimization**: we store no names, no card numbers, no spending and no location.

No method of transmission or storage is completely secure, and we cannot guarantee absolute security. Please use a strong, unique password and turn on two-factor authentication. If you discover a security issue, please report it privately using the email in Section 15 rather than in a public issue.

## 11. Children

The Service is not directed to children under 13, and we do not knowingly collect personal information from children under 13, consistent with the U.S. Children's Online Privacy Protection Act (COPPA). Accounts are for people 18 and older. If you believe a child under 13 has created an account or given us personal information, contact us and we will delete it.

## 12. Your rights and choices

Depending on where you live, you may have rights over your personal information, such as rights under the California Consumer Privacy Act as amended by the California Privacy Rights Act (CCPA/CPRA), other U.S. state privacy laws, or the GDPR. We offer the following to **all** users, wherever they live:

- **Access and portability:** your wallet data is visible in the app, and you can export it as a file at any time. To ask for a copy of your account information (such as your email address and account timestamps), contact us.
- **Correction:** you can edit your wallet in the app. To change your email address, use the account settings if available, or contact us.
- **Deletion:** use "Delete my account" in the app, or contact us.
- **Withdraw consent:** you can turn off location permission at any time in your device settings, and stop using account sync by signing out or deleting your account.
- **No sale or sharing:** we do not sell or share personal information, so there is nothing to opt out of.
- **No discrimination:** we will not treat you differently for exercising your rights.
- **Sensitive information:** we do not collect sensitive personal information as defined by the CCPA/CPRA for the purpose of inferring characteristics about you. (Account credentials are used only to let you sign in.)
- **Complaints:** if the GDPR applies to you, you may also complain to your local data protection authority.

**How to make a request.** Email us at the address in Section 15. We may need to confirm that you control the account's email address before acting on a request. You may use an authorized agent where the law allows; we may ask for proof of authorization. We aim to respond within 30 days and in any case within the time required by applicable law (for example, 45 days under the CCPA).

**Categories (for California residents).** In the past 12 months, for users with an account, we have collected: identifiers (email address; IP address as processed by our providers), account login credentials (as a password hash), and wallet data you choose to sync (which cards you hold and which benefits you used). Sources: you, and your device. Purposes: providing the account and sync, and security. We have not sold or shared any personal information, and we disclose it only to the service providers listed in Section 7.

## 13. Do Not Track and Global Privacy Control

Because we do not track you across websites, sell or share personal information, or use targeted advertising, there is nothing for Do Not Track or Global Privacy Control signals to turn off. We honor them by default in the sense that our practices already match what those signals request.

## 14. International users

PerkPilot is operated from the United States and is focused on U.S. credit cards. If you use the Service from outside the United States, your information (for account users) will be processed in the United States and/or in the region where our providers host their services, which may have data protection laws different from your own. By creating an account, you understand that your information will be processed in this way.

## 15. Contact

- **Email (private requests, including privacy and security):** **[CONTACT EMAIL — to be filled in by the owner]**
- **Feedback:** the in-app “Tell us” form (anonymous; do not include personal information)

## 15A. Debt & loans tools

The "Debt & loans" section (My debts, Payoff plan, Loan calculator, Learn) works only with numbers you type in yourself: what you owe, interest rates, smallest payments, credit limits and due days. We do not connect to any bank, lender or credit bureau, and we never ask for account numbers, logins or your name on an account. These figures are stored only on your device. They are never synced to your PerkPilot account, never included in secret links, and never sent to us or any third party. They leave your device only if you choose to save a backup file and tick "Include my debts" (off by default). Payment reminders use your device's calendar file or local notifications; nothing is sent over the network. We show no lender offers, ads or referrals, and earn nothing from any loan or card you may choose.

## 16. Changes to this Privacy Policy

We may update this Privacy Policy from time to time, for example when we add or change a feature or a provider. We will update the "Last updated" date and, for material changes, give notice in the Service before the change takes effect where practicable. Earlier versions are available on request.
