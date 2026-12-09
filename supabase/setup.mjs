#!/usr/bin/env node
// Configures the PerkPilot Supabase project through the Supabase Management API. Run by .github/workflows/supabase-setup.yml.
//
//   node supabase/setup.mjs auth            PATCH /v1/projects/$REF/config/auth, then read it back and verify every field
//   node supabase/setup.mjs sql <file>      run an (idempotent) SQL file via /v1/projects/$REF/database/query
//   node supabase/setup.mjs verify          check the wallets table, policies and delete_my_account() exist
//   node supabase/setup.mjs auth --dry-run  print the auth payload (no network, no secrets needed)
//
// Needs env SUPABASE_ACCESS_TOKEN (Account -> Access Tokens) and SUPABASE_PROJECT_REF. Optional SITE_URL.
// Secrets are only ever sent in the Authorization header to api.supabase.com and never printed.
// Fails loudly: unknown config fields (checked against the live OpenAPI spec), HTTP errors, or values that did not stick.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const API = 'https://api.supabase.com';
const SPEC_URL = `${API}/api/v1-json`;
const FOUR_CLASSES = "abcdefghijklmnopqrstuvwxyz:ABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789:!@#$%^&*()_+-=[]{};'\\\\:\"|<>?,./`~";

const template = name => readFileSync(join(HERE, 'templates', `${name}.html`), 'utf8');

/** Every auth setting we manage. `providerFields` = all external_*_enabled fields from the spec (all off except email). */
export function buildAuthPayload({ siteUrl = 'https://perkpilot.app', providerFields = [] } = {}) {
  const site = siteUrl.replace(/\/+$/, '');
  const payload = {
    site_url: site,
    uri_allow_list: [
      `${site}/**`,
      'https://www.perkpilot.app/**',
      'https://axat17.github.io/laabh.money/**',
      'http://localhost:5173/**',
      'http://localhost:4173/**',
    ].join(','),
    disable_signup: false,
    external_email_enabled: true,
    mailer_autoconfirm: false,                 // email must be verified before signing in
    mailer_secure_email_change_enabled: true,  // email change confirmed on both old and new address
    mailer_otp_exp: 3600,                      // email links valid for 1 hour
    password_min_length: 12,
    password_required_characters: FOUR_CLASSES, // lower + upper + digits + symbols
    security_update_password_require_reauthentication: false, // the app re-checks via the signed-in session; reset links must work
    mfa_totp_enroll_enabled: true,             // optional authenticator-app 2FA
    mfa_totp_verify_enabled: true,
    mailer_subjects_confirmation: 'Confirm your email for PerkPilot',
    mailer_templates_confirmation_content: template('confirmation'),
    mailer_subjects_recovery: 'Choose a new PerkPilot password',
    mailer_templates_recovery_content: template('recovery'),
    mailer_subjects_email_change: 'Confirm your new email for PerkPilot',
    mailer_templates_email_change_content: template('email_change'),
    mailer_notifications_password_changed_enabled: true,
    mailer_subjects_password_changed_notification: 'Your PerkPilot password was changed',
    mailer_templates_password_changed_notification_content: template('password_changed_notification'),
  };
  for (const f of providerFields) if (/^external_.+_enabled$/.test(f) && f !== 'external_email_enabled') payload[f] = false;
  return payload;
}

/** Throws if any payload key is not an UpdateAuthConfigBody field, or the password enum value is not accepted. */
export function validatePayload(payload, spec) {
  const known = new Set(spec.fields);
  const unknown = Object.keys(payload).filter(k => !known.has(k));
  if (unknown.length) throw new Error(`Unknown auth config field(s) (not in the Management API spec): ${unknown.join(', ')}`);
  if (spec.password_required_characters && !spec.password_required_characters.includes(payload.password_required_characters))
    throw new Error('password_required_characters value is not one the API accepts');
  return true;
}
export function specFromOpenApi(openapi) {
  const p = openapi?.components?.schemas?.UpdateAuthConfigBody?.properties;
  if (!p) throw new Error('Could not find UpdateAuthConfigBody in the Management API spec');
  return { fields: Object.keys(p), password_required_characters: p.password_required_characters?.enum ?? null };
}
/** Fields whose read-back value differs from what we sent (null/undefined on read-back counts as different). */
export function mismatches(sent, got) {
  return Object.keys(sent).filter(k => {
    const a = sent[k], b = got?.[k];
    if (typeof a === 'string' && typeof b === 'string') return a.trim() !== b.trim();
    return a !== b;
  });
}

function env(name) {
  const v = process.env[name];
  if (!v) { console.error(`Missing ${name}. Add it under GitHub -> Settings -> Secrets and variables -> Actions -> Secrets.`); process.exit(2); }
  return v;
}
async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env('SUPABASE_ACCESS_TOKEN')}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}
async function liveSpec() {
  const res = await fetch(SPEC_URL);
  if (!res.ok) throw new Error(`Could not download the Management API spec (${SPEC_URL}): HTTP ${res.status}`);
  return specFromOpenApi(await res.json());
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  const dry = process.argv.includes('--dry-run');
  if (cmd === 'auth') {
    const spec = dry ? JSON.parse(readFileSync(join(HERE, 'auth-config-fields.json'), 'utf8')) : await liveSpec();
    const providerFields = spec.fields.filter(f => /^external_.+_enabled$/.test(f));
    const payload = buildAuthPayload({ siteUrl: process.env.SITE_URL || undefined, providerFields });
    validatePayload(payload, spec);
    if (dry) { console.log(JSON.stringify(payload, null, 2)); return; }
    const ref = env('SUPABASE_PROJECT_REF');
    console.log(`Updating ${Object.keys(payload).length} auth settings...`);
    await api('PATCH', `/v1/projects/${ref}/config/auth`, payload);
    const after = await api('GET', `/v1/projects/${ref}/config/auth`);
    const bad = mismatches(payload, after);
    if (bad.length) throw new Error(`These settings did not stick: ${bad.join(', ')}`);
    console.log('Auth settings applied and verified:');
    for (const k of Object.keys(payload)) console.log(`  ✓ ${k}`);
    return;
  }
  if (cmd === 'sql') {
    if (!arg) throw new Error('usage: setup.mjs sql <file.sql>');
    const ref = env('SUPABASE_PROJECT_REF');
    await api('POST', `/v1/projects/${ref}/database/query`, { query: readFileSync(arg, 'utf8') });
    console.log(`Applied ${arg}`);
    return;
  }
  if (cmd === 'verify') {
    const ref = env('SUPABASE_PROJECT_REF');
    const q = `select
      (select count(*) from information_schema.tables where table_schema='public' and table_name='wallets')::int as wallets_table,
      (select relrowsecurity from pg_class where oid = 'public.wallets'::regclass) as rls_on,
      (select count(*) from pg_policies where schemaname='public' and tablename='wallets')::int as policies,
      (select count(*) from pg_proc where proname='delete_my_account')::int as delete_fn`;
    const rows = await api('POST', `/v1/projects/${ref}/database/query`, { query: q, read_only: true });
    const r = Array.isArray(rows) ? rows[0] : rows;
    console.log(JSON.stringify(r));
    if (!r || r.wallets_table !== 1 || r.rls_on !== true || r.policies < 5 || r.delete_fn !== 1) throw new Error('Database check failed: schema not fully applied');
    console.log('Database schema verified.');
    return;
  }
  console.error('usage: node supabase/setup.mjs auth [--dry-run] | sql <file> | verify');
  process.exit(2);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(`ERROR: ${e.message}`); process.exit(1); });
}
