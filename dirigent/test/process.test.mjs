import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kor } from '../lib/process.mjs';

test('fångar utdata och exitkod', async () => {
  const r = await kor('bash', ['-c', 'echo hej; echo fel >&2; exit 3']);
  assert.equal(r.stdout.trim(), 'hej');
  assert.equal(r.stderr.trim(), 'fel');
  assert.equal(r.exitKod, 3);
  assert.equal(r.avbrutenPga, null);
});

test('indata skickas till stdin', async () => {
  const r = await kor('cat', [], { indata: 'från stdin' });
  assert.equal(r.stdout, 'från stdin');
});

test('tidsgräns avbryter', async () => {
  const r = await kor('sleep', ['5'], { timeoutMs: 100 });
  assert.equal(r.avbrutenPga, 'timeout');
});

test('nödstoppsvakten avbryter', async () => {
  let anrop = 0;
  const r = await kor('sleep', ['5'], { avbryt: { kontroll: async () => ++anrop >= 2, intervallMs: 30 } });
  assert.equal(r.avbrutenPga, 'nodstopp');
});

test('en vakt som kastar fel stoppar inte processen', async () => {
  const r = await kor('bash', ['-c', 'sleep 0.2; echo klar'], {
    avbryt: { kontroll: async () => { throw new Error('nätet nere'); }, intervallMs: 30 },
  });
  assert.equal(r.stdout.trim(), 'klar');
  assert.equal(r.avbrutenPga, null);
});

test('å, ä och ö överlever även när de delas mellan chunkar', async () => {
  const r = await kor('node', ['-e', "const b = Buffer.from('åäö'); process.stdout.write(b.subarray(0, 1)); setTimeout(() => process.stdout.write(b.subarray(1)), 50);"]);
  assert.equal(r.stdout, 'åäö');
});

test('tidsgränsen dödar även barnbarn som håller stdout öppet', async () => {
  const start = Date.now();
  const r = await kor('bash', ['-c', 'sleep 30 & sleep 30'], { timeoutMs: 100 });
  assert.equal(r.avbrutenPga, 'timeout');
  assert.ok(Date.now() - start < 3000, `tog ${Date.now() - start} ms`);
});

test('nödstoppet stoppar processen snabbt', async () => {
  const start = Date.now();
  const r = await kor('sleep', ['30'], { avbryt: { kontroll: async () => true, intervallMs: 30 } });
  assert.equal(r.avbrutenPga, 'nodstopp');
  assert.ok(Date.now() - start < 3000);
});

test('långsam vakt anropas inte överlappande', async () => {
  let samtidigt = 0;
  let max = 0;
  await kor('bash', ['-c', 'sleep 0.4'], {
    avbryt: {
      kontroll: async () => { samtidigt++; max = Math.max(max, samtidigt); await new Promise((l) => setTimeout(l, 150)); samtidigt--; return false; },
      intervallMs: 20,
    },
  });
  assert.equal(max, 1);
});
