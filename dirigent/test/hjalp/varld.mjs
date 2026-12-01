// Bygger en låtsasvärld: ett bart git-repo som "origin", en världsfil för fake-gh
// och en config som pekar på allt. Varje test får en egen värld i en temporär mapp.
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FAKES = fileURLToPath(new URL('../fakes/', import.meta.url));
export const REPO = 'Ali-Hareth/sandlada';

export async function skapaVarld({ issues = [], lage = 'ok', config: extra = {} } = {}) {
  const rot = await mkdtemp(join(tmpdir(), 'dirigent-'));

  const bar = join(rot, 'origin', `${REPO}.git`);
  await mkdir(bar, { recursive: true });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bar]);
  const fro = join(rot, 'fro');
  execFileSync('git', ['init', '-q', '-b', 'main', fro]);
  await writeFile(join(fro, 'README.md'), '# sandlåda\n');
  execFileSync('git', ['-C', fro, 'add', '.']);
  execFileSync('git', ['-C', fro, '-c', 'user.name=test', '-c', 'user.email=test@test', 'commit', '-qm', 'Start']);
  execFileSync('git', ['-C', fro, 'push', '-q', bar, 'main']);

  const varldFil = join(rot, 'varld.json');
  await writeFile(varldFil, JSON.stringify({
    issues: issues.map((i) => ({
      repo: REPO, title: 'Uppgift', body: '', author: 'Ali-Hareth', labels: ['agent'],
      createdAt: '2026-11-01T10:00:00Z', state: 'open', comments: [], ...i,
    })),
    prs: [],
  }, null, 2));
  process.env.FAKE_GH_VARLD = varldFil;
  process.env.FAKE_CLAUDE_LAGE = lage;

  const config = {
    repos: [REPO], agare: 'Ali-Hareth', kontrollRepo: 'Ali-Hareth/agentservern',
    natt: { start: '00:00', slut: '07:00', sistaStart: '06:00' },
    dagMax: 2, veckaMax: 20, jobbTimeoutMin: 1, kvotPausMin: 60,
    budget: { maxUsd: 10, period: 'total' },
    testkommando: { default: 'test ! -f trasig.txt' },
    klonUrl: join(rot, 'origin', '{repo}.git'),
    claudeBin: join(FAKES, 'claude'),
    gitNamn: 'agent (test)', gitEpost: 'agent@test',
    tillatnaVerktyg: ['Read', 'Edit'],
    sajter: [],
    ...extra,
  };
  const t = join(rot, 'tillstand');
  const sokvagar = {
    state: join(t, 'state.json'), korningar: join(t, 'korningar.jsonl'), loggar: join(t, 'loggar'),
    arbete: join(rot, 'arbete'), pausFil: join(rot, 'PAUS'),
  };
  const git = (...a) => execFileSync('git', ['-C', bar, ...a]).toString().trim();
  return {
    rot, config, sokvagar, bar,
    ghBin: join(FAKES, 'gh'),
    varld: async () => JSON.parse(await readFile(varldFil, 'utf8')),
    grenarIOrigin: () => git('branch', '--format=%(refname:short)').split('\n'),
    mainCommit: () => git('rev-parse', 'main'),
  };
}
