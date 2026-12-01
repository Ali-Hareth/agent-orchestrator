// Ett jobb från klon till PR. Dirigenten (inte agenten) pushar och kontrollerar testerna.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { kor } from './process.mjs';
import { tolkaClaude } from './claudeSvar.mjs';
import { grenNamn } from './issues.mjs';
import { prTitel, prKropp } from './prText.mjs';

const PUSH_AV = 'push-avstangd-under-agentkorning';

export async function korJobb({ issue, config, gh, sokvagar, prompt, budgetUsd, nu = () => new Date(), avbryt = null }) {
  const start = nu();
  const id = `${issue.repo.replace('/', '__')}-${issue.number}-${start.toISOString().replace(/[:.]/g, '-')}`;
  const yta = join(sokvagar.arbete, id);
  // Körnings-suffixet gör att ett nytt försök på samma issue inte krockar med en gammal gren.
  const gren = `${grenNamn(issue)}-${start.getTime().toString(36)}`;
  if (!gren.startsWith('agent/')) throw new Error(`otillåtet grennamn ${gren}`);
  const bas = { repo: issue.repo, issue: issue.number, gren, start: start.toISOString() };
  const klart = (resten) => ({ ...bas, ...resten, slut: nu().toISOString() });
  const git = (args) => kor('git', args, { cwd: yta });

  await mkdir(sokvagar.arbete, { recursive: true });
  const url = config.klonUrl.replace('{repo}', issue.repo);
  const klon = await kor('git', ['clone', '--quiet', url, yta]);
  if (klon.exitKod !== 0) return klart({ utfall: 'misslyckad', orsak: `klonen misslyckades: ${klon.stderr.trim()}` });

  const standardgren = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).stdout.trim();
  await git(['checkout', '-q', '-b', gren]);
  await git(['config', 'user.name', config.gitNamn]);
  await git(['config', 'user.email', config.gitEpost]);
  // Stoppar oavsiktlig push från agenten, är ingen säkerhetsgräns.
  await git(['config', 'remote.origin.pushurl', PUSH_AV]);
  const fore = (await git(['rev-parse', 'HEAD'])).stdout.trim();

  const uppgift = `${prompt}\n\n# Issue #${issue.number}: ${issue.title}\n\n${issue.body}\n`;
  const claude = await kor(config.claudeBin, [
    '-p', uppgift,
    '--output-format', 'json',
    '--permission-mode', 'acceptEdits',
    '--max-budget-usd', String(budgetUsd),
    '--allowedTools', ...config.tillatnaVerktyg,
  ], { cwd: yta, timeoutMs: config.jobbTimeoutMin * 60000, avbryt });

  await mkdir(sokvagar.loggar, { recursive: true });
  await writeFile(join(sokvagar.loggar, `${id}.log`), `${claude.stdout}\n--- stderr ---\n${claude.stderr}`);

  const svar = tolkaClaude(claude);
  if (svar.typ === 'kvot') return klart({ utfall: 'kvot', aterstallning: svar.aterstallning?.toISOString() ?? null });
  if (svar.typ === 'nodstopp') return klart({ utfall: 'nodstopp' });
  if (svar.typ === 'timeout') return klart({ utfall: 'misslyckad', orsak: `tidsgränsen ${config.jobbTimeoutMin} min nåddes` });
  if (svar.typ !== 'ok') return klart({ utfall: 'misslyckad', orsak: `Claude: ${svar.text.slice(-1500)}` });

  const efter = (await git(['rev-parse', 'HEAD'])).stdout.trim();
  if (efter === fore) return klart({ utfall: 'misslyckad', orsak: 'agenten gjorde inga commits', kostnadUsd: svar.kostnadUsd });

  const testKommando = config.testkommando[issue.repo] ?? config.testkommando.default;
  // Testerna kör kod som agenten skrivit, så nödstoppet måste gälla även här.
  const test = await kor('bash', ['-lc', testKommando], { cwd: yta, timeoutMs: (config.testTimeoutMin ?? 15) * 60000, avbryt });
  if (test.avbrutenPga === 'nodstopp') return klart({ utfall: 'nodstopp', kostnadUsd: svar.kostnadUsd });
  const testOk = test.exitKod === 0;

  // Arbetsytans .git/config styrs av agenten. Explicit URL och full refspec gör att
  // remote.origin.push och pushurl inte läses, och hooksPath=/dev/null stänger av pre-push-hooks.
  const push = await kor('git', ['-c', 'core.hooksPath=/dev/null', 'push', '--quiet', url, `refs/heads/${gren}:refs/heads/${gren}`], { cwd: yta });
  if (push.exitKod !== 0) return klart({ utfall: 'misslyckad', orsak: `push misslyckades: ${push.stderr.trim()}`, kostnadUsd: svar.kostnadUsd });

  const pr = await gh.skapaPr({
    repo: issue.repo, gren, bas: standardgren, titel: prTitel(issue), utkast: !testOk,
    kropp: prKropp({ issue, sammanfattning: svar.text, testOk, testUtdrag: `${test.stdout}${test.stderr}` }),
  });
  return klart({ utfall: 'klar', testOk, pr, kostnadUsd: svar.kostnadUsd });
}
