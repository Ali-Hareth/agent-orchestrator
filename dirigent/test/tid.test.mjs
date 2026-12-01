import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockholmTid, isoVecka, iFonster } from '../lib/tid.mjs';

test('vintertid är UTC+1', () => {
  assert.deepEqual(stockholmTid(new Date('2026-11-03T05:30:00Z')), {
    datum: '2026-11-03', hhmm: '06:30', vecka: '2026-V45',
  });
});

test('sommartid är UTC+2 och datumet byts vid svensk midnatt', () => {
  assert.deepEqual(stockholmTid(new Date('2026-07-01T22:30:00Z')), {
    datum: '2026-07-02', hhmm: '00:30', vecka: '2026-V27',
  });
});

test('ISO-vecka över årsskiftet', () => {
  assert.equal(isoVecka('2026-01-01'), '2026-V01');
  assert.equal(isoVecka('2025-12-29'), '2026-V01');
  assert.equal(isoVecka('2027-01-01'), '2026-V53');
});

test('tidsfönster, även över midnatt', () => {
  assert.equal(iFonster('00:00', '00:00', '07:00'), true);
  assert.equal(iFonster('06:59', '00:00', '07:00'), true);
  assert.equal(iFonster('07:00', '00:00', '07:00'), false);
  assert.equal(iFonster('23:30', '22:00', '02:00'), true);
  assert.equal(iFonster('03:00', '22:00', '02:00'), false);
});
