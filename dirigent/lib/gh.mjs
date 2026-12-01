// Tunt lager över GitHub CLI. All kontakt med GitHub går härigenom,
// så att integrationstesterna kan byta ut gh mot ett låtsasscript.
import { kor } from './process.mjs';

export function skapaGh(bin = process.env.DIRIGENT_GH || 'gh') {
  async function gh(args, indata = null) {
    const r = await kor(bin, args, { indata });
    if (r.exitKod !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')} misslyckades: ${r.stderr.trim()}`);
    return r.stdout;
  }

  return {
    async listaIssues(repo, etikett) {
      const ut = await gh(['issue', 'list', '--repo', repo, '--label', etikett, '--state', 'open',
        '--limit', '100', '--json', 'number,title,body,author,labels,createdAt']);
      return JSON.parse(ut).map((i) => ({
        repo, number: i.number, title: i.title, body: i.body ?? '', author: i.author?.login ?? '',
        labels: (i.labels ?? []).map((l) => l.name), createdAt: i.createdAt,
      }));
    },
    async andraEtiketter(repo, nr, { lagg = [], ta = [] }) {
      const args = ['issue', 'edit', String(nr), '--repo', repo];
      for (const l of lagg) args.push('--add-label', l);
      for (const l of ta) args.push('--remove-label', l);
      await gh(args);
    },
    async kommentera(repo, nr, text) {
      await gh(['issue', 'comment', String(nr), '--repo', repo, '--body-file', '-'], text);
    },
    async skapaPr({ repo, gren, bas, titel, kropp, utkast }) {
      const args = ['pr', 'create', '--repo', repo, '--head', gren, '--base', bas, '--title', titel, '--body-file', '-'];
      if (utkast) args.push('--draft');
      return (await gh(args, kropp)).trim();
    },
    async skapaIssue(repo, titel, kropp, etiketter = []) {
      const args = ['issue', 'create', '--repo', repo, '--title', titel, '--body-file', '-'];
      for (const l of etiketter) args.push('--label', l);
      return (await gh(args, kropp)).trim();
    },
    async stangIssue(repo, nr) {
      await gh(['issue', 'close', String(nr), '--repo', repo]);
    },
    async listaAgentPrs(repo) {
      const ut = await gh(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100',
        '--json', 'number,title,url,headRefName,isDraft']);
      return JSON.parse(ut).filter((p) => p.headRefName.startsWith('agent/')).map((p) => ({ repo, ...p }));
    },
  };
}
