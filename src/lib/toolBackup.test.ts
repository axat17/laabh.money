import { beforeEach, describe, expect, it } from 'vitest';
import { exportJson, emptyWallet, importJson } from './store';
import { GOALS_KEY } from './goals/store';
import { readTools, restoreTools, toolLabels, toolsIn, withTools } from './toolBackup';

const goals = { v: 1, goals: [{ id: 'g1', name: 'Trip', targetCents: 100000, savedCents: 5000, createdAt: '2026-12-01' }] };
beforeEach(() => localStorage.clear());

describe('tools in the backup file', () => {
  it('leaves the file alone when no tool has anything in it', () => {
    const f = exportJson(emptyWallet());
    expect(readTools()).toEqual({}); expect(withTools(f, {})).toBe(f);
  });
  it('round-trips, and the card part still opens', () => {
    localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    const tools = readTools();
    expect(toolLabels(tools)).toEqual(['savings goals']);
    const file = withTools(exportJson(emptyWallet()), tools);
    localStorage.clear();
    expect(importJson(file).ok).toBe(true);
    expect(restoreTools(toolsIn(file)).ok).toBe(true);
    expect(readTools()).toEqual(tools);
  });
  it('undo puts back what was there, even when that was nothing', () => {
    const { before } = restoreTools({ goals });
    expect(Object.keys(readTools())).toEqual(['goals']);
    restoreTools(before);
    expect(readTools()).toEqual({});
  });
  it('ignores junk and unknown tools', () => {
    for (const t of ['nope', '[]', 'null', '{"tools":7}', '{"tools":{"evil":{"a":1},"constructor":{},"goals":"x","budget":null}}']) expect(toolsIn(t)).toEqual({});
  });
});
