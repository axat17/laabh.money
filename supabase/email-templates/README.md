# Email templates (paste into Supabase)
Supabase dashboard → Authentication → Emails → Templates. Paste each file's HTML into the matching template:
- `confirm-signup.html` → **Confirm sign up** (subject: `Confirm your PerkPilot email`)
- `reset-password.html` → **Reset password** (subject: `Reset your PerkPilot password`)
- `change-email.html` → **Change email address** (subject: `Confirm your new PerkPilot email`)
Keep `{{ .ConfirmationURL }}` exactly as written. Sender name and address are set under Authentication → Emails → SMTP Settings.
