import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valjIssue, strandadeJobb, grenNamn } from '../lib/issues.mjs';

const config = { repos: ['Ali-Hareth/sandlada'], agare: 'Ali-Hareth' };
const issue = (o) => ({
  repo: 'Ali-Hareth/sandlada', number: 1, title: 'T', body: '', author: 'Ali-Hareth',
  labels: ['agent'], createdAt: '2026-11-01T10:00:00Z', ...o,
});

test('äldsta issuet väljs', () => {
  const v = valjIssue([
    issue({ number: 2, createdAt: '2026-11-02T10:00:00Z' }),
    issue({ number: 1, createdAt: '2026-11-01T10:00:00Z' }),
  ], config);
  assert.equal(v.number, 1);
});

test('annan författare ignoreras (prompt injection)', () => {
  assert.equal(valjIssue([issue({ author: 'nagonannan' })], config), null);
});

test('repo utanför tillåtelselistan ignoreras', () => {
  assert.equal(valjIssue([issue({ repo: 'Ali-Hareth/Java-Lab6' })], config), null);
});

test('issues som redan är tagna, klara eller misslyckade ignoreras', () => {
  for (const l of ['agent-jobbar', 'agent-klar', 'agent-misslyckad']) {
    assert.equal(valjIssue([issue({ labels: ['agent', l] })], config), null);
  }
});

test('utan etiketten agent väljs inget', () => {
  assert.equal(valjIssue([issue({ labels: [] })], config), null);
});

test('strandade jobb hittas bara i tillåtna repos', () => {
  const s = strandadeJobb([
    issue({ number: 3, labels: ['agent', 'agent-jobbar'] }),
    issue({ number: 4, repo: 'Ali-Hareth/annat', labels: ['agent', 'agent-jobbar'] }),
  ], config);
  assert.deepEqual(s.map((i) => i.number), [3]);
});

test('grennamn med svenska tecken', () => {
  assert.equal(grenNamn(issue({ number: 7, title: 'Lägg till Ö-knapp på Startsidan!' })),
    'agent/7-lagg-till-o-knapp-pa-startsidan');
});

test('grennamn kortas och tomma titlar får ett namn', () => {
  const lang = grenNamn(issue({ number: 8, title: 'a'.repeat(30) + ' ' + 'b'.repeat(30) }));
  assert.ok(lang.length <= 'agent/8-'.length + 40);
  assert.ok(!lang.endsWith('-'));
  assert.equal(grenNamn(issue({ number: 3, title: '!!!' })), 'agent/3-uppgift');
});
