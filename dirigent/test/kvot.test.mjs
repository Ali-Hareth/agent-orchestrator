import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tomtState, farStarta, registreraStart, registreraKostnad, aterstaendeBudget, sattKvotPaus,
} from '../lib/kvot.mjs';

const config = {
  natt: { start: '00:00', slut: '07:00', sistaStart: '06:00' },
  dagMax: 2, veckaMax: 20, kvotPausMin: 60,
  budget: { maxUsd: 10, period: 'total' },
};
// November: Stockholm är UTC+1. 13:00Z = 14:00, 01:00Z = 02:00, 05:30Z = 06:30.
const DAG = new Date('2026-11-03T13:00:00Z');
const NATT = new Date('2026-11-03T01:00:00Z');
const SENT = new Date('2026-11-03T05:30:00Z');
const idag = { datum: '2026-11-03', vecka: '2026-V45', budgetNyckel: 'total' };

test('natt: får starta', () => {
  assert.deepEqual(farStarta(tomtState(), config, NATT), { ok: true, skal: 'natt' });
});

test('efter sista start på natten: får inte starta', () => {
  const r = farStarta(tomtState(), config, SENT);
  assert.equal(r.ok, false);
  assert.match(r.skal, /06:00/);
});

test('dag: dagtaket stoppar', () => {
  const r = farStarta({ ...tomtState(), ...idag, dagJobb: 2, veckaJobb: 2 }, config, DAG);
  assert.equal(r.ok, false);
  assert.match(r.skal, /dagtaket/);
});

test('dag: gårdagens jobb räknas inte', () => {
  const r = farStarta({ ...tomtState(), ...idag, datum: '2026-11-02', dagJobb: 2, veckaJobb: 2 }, config, DAG);
  assert.equal(r.ok, true);
});

test('veckotaket stoppar även på natten', () => {
  const r = farStarta({ ...tomtState(), ...idag, veckaJobb: 20 }, config, NATT);
  assert.equal(r.ok, false);
  assert.match(r.skal, /veckotaket/);
});

test('kvotpaus i framtiden stoppar, i det förflutna inte', () => {
  const framtid = { ...tomtState(), ...idag, pausTill: '2026-11-03T14:00:00.000Z' };
  assert.equal(farStarta(framtid, config, DAG).ok, false);
  const passerad = { ...tomtState(), ...idag, pausTill: '2026-11-03T12:00:00.000Z' };
  assert.equal(farStarta(passerad, config, DAG).ok, true);
});

test('budgeten stoppar när taket är nått', () => {
  const r = farStarta({ ...tomtState(), ...idag, budgetAnvandUsd: 10 }, config, NATT);
  assert.equal(r.ok, false);
  assert.match(r.skal, /budget/);
});

test('budgetperioden månad nollställs vid nytt månadsskifte', () => {
  const manad = { ...config, budget: { maxUsd: 10, period: 'manad' } };
  const r = farStarta({ ...tomtState(), ...idag, budgetNyckel: '2026-10', budgetAnvandUsd: 10 }, manad, NATT);
  assert.equal(r.ok, true);
});

test('registreraStart: natt räknas bara mot veckan', () => {
  const s = registreraStart(tomtState(), config, NATT);
  assert.equal(s.dagJobb, 0);
  assert.equal(s.veckaJobb, 1);
});

test('registreraStart: dag räknas mot både dag och vecka', () => {
  const s = registreraStart(tomtState(), config, DAG);
  assert.equal(s.dagJobb, 1);
  assert.equal(s.veckaJobb, 1);
});

test('registreraKostnad och aterstaendeBudget', () => {
  let s = registreraKostnad(tomtState(), config, DAG, 2.5);
  s = registreraKostnad(s, config, DAG, null); // okänd kostnad ändrar inget
  assert.equal(s.budgetAnvandUsd, 2.5);
  assert.equal(aterstaendeBudget(s, config, DAG), 7.5);
});

test('sattKvotPaus: standard 60 minuter, annars Claudes tid', () => {
  assert.equal(sattKvotPaus(tomtState(), config, DAG, null).pausTill, '2026-11-03T14:00:00.000Z');
  const tid = new Date('2026-11-03T18:00:00Z');
  assert.equal(sattKvotPaus(tomtState(), config, DAG, tid).pausTill, '2026-11-03T18:00:00.000Z');
});
