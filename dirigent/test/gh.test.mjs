import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skapaGh } from '../lib/gh.mjs';
import { skapaVarld, REPO } from './hjalp/varld.mjs';

test('listaIssues normaliserar formen', async () => {
  const v = await skapaVarld({ issues: [{ number: 5, title: 'Hej', labels: ['agent', 'x'] }] });
  const gh = skapaGh(v.ghBin);
  assert.deepEqual(await gh.listaIssues(REPO, 'agent'), [{
    repo: REPO, number: 5, title: 'Hej', body: '', author: 'Ali-Hareth',
    labels: ['agent', 'x'], createdAt: '2026-11-01T10:00:00Z',
  }]);
});

test('etiketter, kommentar, PR och issue', async () => {
  const v = await skapaVarld({ issues: [{ number: 1 }] });
  const gh = skapaGh(v.ghBin);
  await gh.andraEtiketter(REPO, 1, { lagg: ['agent-jobbar'], ta: ['agent'] });
  await gh.kommentera(REPO, 1, 'Jag tar den här.');
  const pr = await gh.skapaPr({ repo: REPO, gren: 'agent/1-x', bas: 'main', titel: 'T', kropp: 'K', utkast: true });
  const nytt = await gh.skapaIssue(REPO, 'Rapport', 'Text', ['morgonrapport']);
  await gh.stangIssue(REPO, 1);
  const w = await v.varld();
  assert.deepEqual(w.issues[0].labels, ['agent-jobbar']);
  assert.deepEqual(w.issues[0].comments, ['Jag tar den här.']);
  assert.equal(w.issues[0].state, 'closed');
  assert.equal(pr, `https://github.com/${REPO}/pull/1`);
  assert.equal(w.prs[0].draft, true);
  assert.equal(w.prs[0].body, 'K');
  assert.equal(nytt, `https://github.com/${REPO}/issues/2`);
  assert.deepEqual((await gh.listaAgentPrs(REPO)).map((p) => p.headRefName), ['agent/1-x']);
});

test('fel från gh blir ett kastat fel med förklaring', async () => {
  const v = await skapaVarld();
  const gh = skapaGh(v.ghBin);
  await assert.rejects(() => gh.stangIssue(REPO, 99), /gh issue close/);
});
