import { describe, expect, it } from 'vitest';
import { addMonths, addDays, isValidYMD, diffDays } from './dates';
import { annualValue, windowFor, windowsBetween } from './periods';

describe('dates', () => {
  it('clamps month math and leap days', () => {
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2024-02-29', 48)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -2)).toBe('2025-11-15');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-12-06', '2026-12-31')).toBe(25);
    expect(isValidYMD('2026-02-29')).toBe(false);
    expect(isValidYMD('2024-02-29')).toBe(true);
  });
});

describe('calendar period windows', () => {
  it('computes keys and bounds', () => {
    expect(windowFor('monthly', 'calendar', '2026-12-06')).toEqual({ key: '2026-12', start: '2026-12-01', end: '2026-12-31' });
    expect(windowFor('quarterly', 'calendar', '2026-12-06')).toEqual({ key: '2026-Q4', start: '2026-10-01', end: '2026-12-31' });
    expect(windowFor('quarterly', 'calendar', '2026-02-28')).toMatchObject({ key: '2026-Q1', end: '2026-03-31' });
    expect(windowFor('semiannual', 'calendar', '2026-06-30')).toEqual({ key: '2026-H1', start: '2026-01-01', end: '2026-06-30' });
    expect(windowFor('semiannual', 'calendar', '2026-07-01')).toMatchObject({ key: '2026-H2', end: '2026-12-31' });
    expect(windowFor('annual', 'calendar', '2026-12-06')).toEqual({ key: '2026', start: '2026-01-01', end: '2026-12-31' });
    expect(windowFor('monthly', 'calendar', '2024-02-10')!.end).toBe('2024-02-29');
    expect(windowFor('onetime', 'calendar', '2026-12-06')!.key).toBe('once');
    expect(windowFor('multiyear', 'calendar', '2026-12-06')).toMatchObject({ key: '2024-2027', start: '2024-01-01', end: '2027-12-31' });
  });
});

describe('anniversary windows', () => {
  it('needs an open date', () => expect(windowFor('annual', 'anniversary', '2026-12-06')).toBeNull());
  it('rolls on the anniversary day', () => {
    expect(windowFor('annual', 'anniversary', '2026-03-14', '2022-03-15')).toMatchObject({ key: 'anniv-2025-03-15', start: '2025-03-15', end: '2026-03-14' });
    expect(windowFor('annual', 'anniversary', '2026-03-15', '2022-03-15')).toMatchObject({ key: 'anniv-2026-03-15', end: '2027-03-14' });
  });
  it('handles leap-day open dates', () => {
    expect(windowFor('annual', 'anniversary', '2025-02-27', '2024-02-29')).toMatchObject({ start: '2024-02-29', end: '2025-02-27' });
    expect(windowFor('annual', 'anniversary', '2025-02-28', '2024-02-29')).toMatchObject({ start: '2025-02-28', end: '2026-02-27' });
    expect(windowFor('annual', 'anniversary', '2028-02-29', '2024-02-29')).toMatchObject({ start: '2028-02-29' });
  });
  it('supports monthly/quarterly anniversary cycles', () => {
    expect(windowFor('monthly', 'anniversary', '2026-12-06', '2020-01-31')).toMatchObject({ start: '2026-11-30', end: '2026-12-30' });
    expect(windowFor('quarterly', 'anniversary', '2026-12-06', '2026-10-20')).toMatchObject({ start: '2026-10-20', end: '2027-01-19' });
  });
  it('windowsBetween enumerates contiguous windows', () => {
    const ws = windowsBetween('quarterly', 'calendar', '2026-01-01', '2026-12-31');
    expect(ws.map(w => w.key)).toEqual(['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4']);
    expect(windowsBetween('annual', 'anniversary', '2026-01-01', '2026-12-31', '2020-06-15').map(w => w.start)).toEqual(['2025-06-15', '2026-06-15']);
  });
});

describe('annualValue', () => {
  it('multiplies by periods per year', () => {
    expect(annualValue({ valueUsd: 10, period: 'monthly' })).toBe(120);
    expect(annualValue({ valueUsd: 50, period: 'semiannual' })).toBe(100);
    expect(annualValue({ valueUsd: 100, period: 'multiyear' })).toBe(25);
    expect(annualValue({ valueUsd: 100, period: 'onetime' })).toBe(0);
  });
});
