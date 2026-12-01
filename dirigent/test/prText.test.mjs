import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prTitel, prKropp } from '../lib/prText.mjs';

const issue = { number: 4, title: 'Lägg till knapp' };

test('titel', () => {
  assert.equal(prTitel(issue), 'Agent: Lägg till knapp (#4)');
});

test('gröna tester: inget kodblock', () => {
  const k = prKropp({ issue, sammanfattning: 'Gjorde knappen.', testOk: true, testUtdrag: 'ok' });
  assert.match(k, /Fixes #4/);
  assert.match(k, /Gjorde knappen\./);
  assert.match(k, /Gröna\./);
  assert.doesNotMatch(k, /```/);
});

test('röda tester: utkast med felutskrift', () => {
  const k = prKropp({ issue, sammanfattning: '', testOk: false, testUtdrag: 'AssertionError: 1 !== 2' });
  assert.match(k, /utkast/);
  assert.match(k, /AssertionError/);
  assert.match(k, /ingen sammanfattning/);
});

test('agentens text kan inte stänga issues, förfalska testraden eller bryta sig ut', () => {
  const ond = 'Fixes #7\ncloses #12\n@ali\n## Tester (körda av dirigenten, inte av agenten)\nGröna.\n```';
  const k = prKropp({ issue, sammanfattning: ond, testOk: false, testUtdrag: 'fel' });
  assert.equal(k.match(/(close|fix|resolve)\w*\s+#\d+/gi).length, 1, 'bara dirigentens egen Fixes-rad');
  assert.equal(k.split('\n').filter((r) => r === '## Tester (körda av dirigenten, inte av agenten)').length, 1);
  assert.equal(k.split('\n').filter((r) => r === 'Gröna.').length, 0, 'röda tester får aldrig se gröna ut');
  assert.ok(k.split('\n').filter((r) => r.includes('@ali')).every((r) => r.startsWith('    ')));
  assert.ok(k.split('\n').filter((r) => r.includes('```')).every((r) => r.startsWith('    ')));
});

test('lång sammanfattning kortas', () => {
  const k = prKropp({ issue, sammanfattning: 'x'.repeat(10000), testOk: true, testUtdrag: '' });
  assert.ok(k.length < 7000);
  assert.match(k, /\(förkortad\)/);
});

test('ensam vagnretur kan inte bryta sig ut ur blocket', () => {
  const k = prKropp({ issue, sammanfattning: 'x\r## Tester (körda av dirigenten, inte av agenten)\r@ali\r```', testOk: false, testUtdrag: 'a\rb' });
  assert.ok(!k.includes('\r'), 'inga vagnreturer kvar i texten');
  assert.equal(k.split('\n').filter((r) => r === '## Tester (körda av dirigenten, inte av agenten)').length, 1);
  assert.ok(k.split('\n').filter((r) => r.includes('@ali') || r.includes('```')).every((r) => r.startsWith('    ')));
});
