// Guards for the Supabase set-up files (no network).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error plain .mjs script without types
import { buildAuthPayload, mismatches, specFromOpenApi, validatePayload } from './setup.mjs';

const dir = join(process.cwd(), 'supabase');
const spec = JSON.parse(readFileSync(join(dir, 'auth-config-fields.json'), 'utf8'));

describe('supabase set-up', () => {
  it('schema.sql starts with the first migration (later migrations add to it)', () => {
    const migs = readdirSync(join(dir, 'migrations')).filter(f => f.endsWith('.sql'));
    expect(migs[0]).toBe('20261209000000_wallets.sql');
    expect(readFileSync(join(dir, 'schema.sql'), 'utf8').startsWith(readFileSync(join(dir, 'migrations', migs[0]), 'utf8'))).toBe(true);
  });
  it('auth payload uses only real Management API fields and the strict password rules', () => {
    const providers = spec.fields.filter((f: string) => /^external_.+_enabled$/.test(f));
    const p = buildAuthPayload({ providerFields: providers });
    expect(validatePayload(p, spec)).toBe(true);
    expect(p).toMatchObject({ site_url: 'https://perkpilot.app', mailer_autoconfirm: false, password_min_length: 12, mfa_totp_enroll_enabled: true, mfa_totp_verify_enabled: true, external_email_enabled: true, external_google_enabled: false, external_apple_enabled: false, external_anonymous_users_enabled: false });
    expect(p.password_required_characters).toBe(spec.password_required_characters[2]); // lower:upper:digits:symbols
    expect(p.uri_allow_list.split(',')).toEqual(expect.arrayContaining(['https://perkpilot.app/**', 'https://www.perkpilot.app/**', 'https://axat17.github.io/laabh.money/**', 'http://localhost:5173/**']));
    for (const k of ['confirmation', 'recovery', 'email_change']) expect(p[`mailer_templates_${k}_content`]).toContain('{{ .ConfirmationURL }}');
  });
  it('fails loudly on unknown fields and reports settings that did not stick', () => {
    expect(() => validatePayload({ made_up_field: 1 }, spec)).toThrow(/made_up_field/);
    expect(() => specFromOpenApi({})).toThrow(/UpdateAuthConfigBody/);
    expect(mismatches({ a: 1, b: 'x ' , c: true }, { a: 1, b: 'x', c: null })).toEqual(['c']);
  });
});
