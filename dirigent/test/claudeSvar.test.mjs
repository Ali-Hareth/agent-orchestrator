import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tolkaClaude, hittaAterstallning } from '../lib/claudeSvar.mjs';

const json = (o) => JSON.stringify(o);

test('lyckat svar med kostnad', () => {
  const r = tolkaClaude({
    exitKod: 0,
    stdout: json({ type: 'result', subtype: 'success', is_error: false, result: 'Klart.', total_cost_usd: 0.42 }),
    avbrutenPga: null,
  });
  assert.deepEqual(r, { typ: 'ok', text: 'Klart.', kostnadUsd: 0.42 });
});

test('lyckat svar utan kostnad ger kostnadUsd null', () => {
  const r = tolkaClaude({ exitKod: 0, stdout: json({ is_error: false, result: 'Ok.' }), avbrutenPga: null });
  assert.equal(r.kostnadUsd, null);
});

test('kvoten slut, med återställningstid som epoch', () => {
  const r = tolkaClaude({
    exitKod: 1,
    stdout: json({ is_error: true, result: 'Claude AI usage limit reached|1793800000' }),
    avbrutenPga: null,
  });
  assert.equal(r.typ, 'kvot');
  assert.equal(r.aterstallning.toISOString(), new Date(1793800000 * 1000).toISOString());
});

test('timeout och nödstopp går före allt annat', () => {
  assert.equal(tolkaClaude({ exitKod: -1, stdout: '', avbrutenPga: 'timeout' }).typ, 'timeout');
  assert.equal(tolkaClaude({ exitKod: -1, stdout: '', avbrutenPga: 'nodstopp' }).typ, 'nodstopp');
});

test('fel som inte är kvot', () => {
  const r = tolkaClaude({ exitKod: 1, stdout: json({ is_error: true, result: 'Exceeded USD budget' }), avbrutenPga: null });
  assert.equal(r.typ, 'fel');
  assert.match(r.text, /budget/);
});

test('trasig utdata blir fel', () => {
  const r = tolkaClaude({ exitKod: 139, stdout: 'Segmentation fault', avbrutenPga: null });
  assert.equal(r.typ, 'fel');
  assert.match(r.text, /Segmentation/);
});

test('kvot som bara syns i stderr', () => {
  const r = tolkaClaude({ exitKod: 1, stdout: '', stderr: 'Error: usage limit reached, resets 1793800000', avbrutenPga: null });
  assert.equal(r.typ, 'kvot');
  assert.equal(r.aterstallning.toISOString(), new Date(1793800000 * 1000).toISOString());
});

test('lyckat svar som nämner rate limit är fortfarande ok', () => {
  const r = tolkaClaude({ exitKod: 0, stdout: JSON.stringify({ is_error: false, result: 'La till hantering av rate limit.' }), avbrutenPga: null });
  assert.equal(r.typ, 'ok');
});

test('varningsrad efter json förstör inte ett lyckat svar', () => {
  const stdout = `${JSON.stringify({ is_error: false, result: 'Klart.' })}\nWarning: något\n`;
  assert.equal(tolkaClaude({ exitKod: 0, stdout, avbrutenPga: null }).typ, 'ok');
});

test('flerradig json tolkas', () => {
  const stdout = JSON.stringify({ is_error: false, result: 'Klart.' }, null, 2);
  assert.equal(tolkaClaude({ exitKod: 0, stdout, avbrutenPga: null }).typ, 'ok');
});

test('återställningstid som iso och ogiltigt datum', () => {
  assert.equal(hittaAterstallning('resets 2026-11-04T10:00:00Z').toISOString(), '2026-11-04T10:00:00.000Z');
  assert.equal(hittaAterstallning('resets 2026-99-99T99:99Z'), null);
  assert.equal(hittaAterstallning('ingen tid här'), null);
});
