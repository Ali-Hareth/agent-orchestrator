import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { korJobb } from '../lib/korning.mjs';
import { skapaGh } from '../lib/gh.mjs';
import { skapaVarld, REPO } from './hjalp/varld.mjs';

const issue = { repo: REPO, number: 1, title: 'Lägg till fil', body: 'Skapa agent.txt', author: 'Ali-Hareth', labels: ['agent'], createdAt: '2026-11-01T10:00:00Z' };
const kor = (v, extra = {}) => korJobb({ issue, config: v.config, gh: skapaGh(v.ghBin), sokvagar: v.sokvagar, prompt: 'Gör uppgiften.', budgetUsd: 10, ...extra });

test('lyckat jobb: gren pushad, PR skapad, main orörd', async () => {
  const v = await skapaVarld({ lage: 'ok' });
  const mainFore = v.mainCommit();
  const r = await kor(v);
  assert.equal(r.utfall, 'klar');
  assert.equal(r.testOk, true);
  assert.equal(r.kostnadUsd, 0.12);
  assert.ok(r.gren.startsWith('agent/1-lagg-till-fil-'), r.gren);
  assert.ok(v.grenarIOrigin().includes(r.gren));
  assert.equal(v.mainCommit(), mainFore, 'agenten fick inte pusha till main');
  const w = await v.varld();
  assert.equal(w.prs[0].draft, false);
  assert.equal(w.prs[0].base, 'main');
  assert.match(w.prs[0].body, /Fixes #1/);
  assert.equal((await readdir(v.sokvagar.loggar)).length, 1, 'Claudes utdata sparas i en loggfil');
});

test('röda tester ger en utkast-PR', async () => {
  const v = await skapaVarld({ lage: 'rod' });
  const r = await kor(v);
  assert.equal(r.utfall, 'klar');
  assert.equal(r.testOk, false);
  assert.equal((await v.varld()).prs[0].draft, true);
});

test('inga commits ger misslyckat utan PR', async () => {
  const v = await skapaVarld({ lage: 'inga-commits' });
  const r = await kor(v);
  assert.equal(r.utfall, 'misslyckad');
  assert.match(r.orsak, /inga commits/);
  assert.equal((await v.varld()).prs.length, 0);
});

test('kvoten slut ger utfallet kvot med återställningstid', async () => {
  const v = await skapaVarld({ lage: 'kvot' });
  const r = await kor(v);
  assert.equal(r.utfall, 'kvot');
  assert.equal(r.aterstallning, new Date(1793800000 * 1000).toISOString());
});

test('tidsgränsen ger misslyckat', async () => {
  const v = await skapaVarld({ lage: 'hang', config: { jobbTimeoutMin: 0.002 } });
  const r = await kor(v);
  assert.equal(r.utfall, 'misslyckad');
  assert.match(r.orsak, /tidsgränsen/);
});

test('nödstopp under körningen', async () => {
  const v = await skapaVarld({ lage: 'hang' });
  let n = 0;
  const r = await kor(v, { avbryt: { kontroll: async () => ++n >= 3, intervallMs: 50 } });
  assert.equal(r.utfall, 'nodstopp');
  assert.equal((await v.varld()).prs.length, 0);
});

test('agenten kan inte styra dirigentens push till main via git-config', async () => {
  const v = await skapaVarld({ lage: 'kapa-push' });
  const mainFore = v.mainCommit();
  const r = await kor(v);
  assert.equal(r.utfall, 'klar');
  assert.equal(v.mainCommit(), mainFore, 'main flyttades av en kapad push');
  assert.ok(v.grenarIOrigin().includes(r.gren), 'agentgrenen ska finnas i origin');
});

test('nödstopp under testfasen stoppar innan push', async () => {
  const markor = join(tmpdir(), `testfas-${process.pid}-${Date.now()}`);
  const v = await skapaVarld({ lage: 'ok', config: { testkommando: { default: `touch "${markor}"; sleep 30` } } });
  const t0 = Date.now();
  const r = await kor(v, { avbryt: { kontroll: async () => existsSync(markor), intervallMs: 50 } });
  assert.equal(r.utfall, 'nodstopp');
  assert.ok(Date.now() - t0 < 20000, 'testerna fick köra klart trots nödstopp');
  assert.equal((await v.varld()).prs.length, 0);
  assert.ok(!v.grenarIOrigin().some((g) => g.startsWith('agent/')), 'ingen agentgren får pushas');
});

test('nytt försök på samma issue får en egen gren', async () => {
  const v = await skapaVarld({ lage: 'ok' });
  const forsta = await kor(v, { nu: () => new Date('2026-11-03T01:00:00Z') });
  const andra = await kor(v, { nu: () => new Date('2026-11-03T02:00:00Z') });
  assert.equal(forsta.utfall, 'klar');
  assert.equal(andra.utfall, 'klar', andra.orsak);
  assert.notEqual(forsta.gren, andra.gren);
  assert.ok(andra.gren.startsWith('agent/1-lagg-till-fil-'));
});
