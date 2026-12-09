import { checkPassword, passwordCore } from './password';

describe('password checker', () => {
  it('accepts a strong password', () => {
    const r = checkPassword('Tulip-Rocket-92-Lamp', 'me@example.com');
    expect(r).toMatchObject({ ok: true, problems: [] });
    expect(r.score).toBeGreaterThanOrEqual(2);
  });
  it('requires length and all four kinds of character', () => {
    const r = checkPassword('short');
    expect(r.ok).toBe(false);
    expect(r.problems.join(' ')).toMatch(/12 characters/);
    expect(r.problems.join(' ')).toMatch(/capital/);
    expect(r.problems.join(' ')).toMatch(/number/);
    expect(r.problems.join(' ')).toMatch(/symbol/);
    expect(checkPassword('nouppercase12!x').problems).toEqual(['Add a capital letter (A–Z).']);
  });
  it('blocks common passwords even with decorations and leetspeak', () => {
    expect(passwordCore('P@ssw0rd2024!')).toBe('password');
    expect(checkPassword('P@ssw0rd2024!!').problems.join(' ')).toMatch(/very common/);
    expect(checkPassword('Football#19977').problems.join(' ')).toMatch(/very common/);
  });
  it('blocks the email name, repeats and sequences', () => {
    expect(checkPassword('Xx-Jordanna-77z', 'jordanna.k@example.com').problems.join(' ')).toMatch(/email name/);
    expect(checkPassword('Grape!!!!Moon9Z').problems.join(' ')).toMatch(/4 times/);
    expect(checkPassword('Grape#1234MoonZ').problems.join(' ')).toMatch(/1234/);
  });
  it('scores weak passwords low', () => {
    expect(checkPassword('').score).toBe(0);
    expect(checkPassword('abc').label).toBe('Too weak');
  });
});
