import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, utimes, readdir, appendFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lasState, sparaState, loggaKorning, lasKorningar } from '../lib/state.mjs';
import { tomtState } from '../lib/kvot.mjs';
import { rensaGamlaArbetsytor } from '../lib/arbete.mjs';

test('saknad state-fil ger tomt tillstånd, sparat läses tillbaka', async () => {
  const mapp = await mkdtemp(join(tmpdir(), 'state-'));
  const fil = join(mapp, 'under', 'state.json');
  assert.deepEqual(await lasState(fil), tomtState());
  await sparaState(fil, { ...tomtState(), veckaJobb: 3 });
  assert.equal((await lasState(fil)).veckaJobb, 3);
});

test('körningar loggas och filtreras på tid', async () => {
  const fil = join(await mkdtemp(join(tmpdir(), 'logg-')), 'korningar.jsonl');
  await loggaKorning(fil, { start: '2026-11-01T10:00:00.000Z', utfall: 'klar' });
  await loggaKorning(fil, { start: '2026-11-03T02:00:00.000Z', utfall: 'misslyckad' });
  const r = await lasKorningar(fil, new Date('2026-11-02T07:00:00Z'));
  assert.deepEqual(r.map((k) => k.utfall), ['misslyckad']);
});

test('arbetsytor äldre än 7 dagar tas bort', async () => {
  const rot = await mkdtemp(join(tmpdir(), 'arbete-'));
  await mkdir(join(rot, 'gammal'));
  await mkdir(join(rot, 'ny'));
  const gammal = new Date('2026-10-20T00:00:00Z');
  await utimes(join(rot, 'gammal'), gammal, gammal);
  const borta = await rensaGamlaArbetsytor(rot, new Date('2026-11-03T00:00:00Z'), 7);
  assert.equal(borta.length, 1);
  assert.deepEqual(await readdir(rot), ['ny']);
});

test('en trasig rad i loggen hoppas över', async () => {
  const fil = join(await mkdtemp(join(tmpdir(), 'logg-')), 'korningar.jsonl');
  await loggaKorning(fil, { start: '2026-11-03T02:00:00.000Z', utfall: 'klar' });
  await appendFile(fil, '{"start":"2026-11-03T03:00:00.000Z","utfa\n');
  await loggaKorning(fil, { start: '2026-11-03T04:00:00.000Z', utfall: 'misslyckad' });
  const r = await lasKorningar(fil, new Date('2026-11-01T00:00:00Z'));
  assert.deepEqual(r.map((k) => k.utfall), ['klar', 'misslyckad']);
});

test('en trasig symlänk stoppar inte rensningen', async () => {
  const rot = await mkdtemp(join(tmpdir(), 'arbete-'));
  await mkdir(join(rot, 'gammal'));
  const gammal = new Date('2026-10-20T00:00:00Z');
  await utimes(join(rot, 'gammal'), gammal, gammal);
  await symlink(join(rot, 'finns-inte'), join(rot, 'trasig-lank'));
  await rensaGamlaArbetsytor(rot, new Date('2026-11-03T00:00:00Z'), 7);
  assert.ok(!(await readdir(rot)).includes('gammal'));
});
