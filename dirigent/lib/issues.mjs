// Etiketter, val av issue och grennamn.
export const ETIKETTER = {
  agent: 'agent',
  jobbar: 'agent-jobbar',
  klar: 'agent-klar',
  misslyckad: 'agent-misslyckad',
  paus: 'agent-paus',
  rapport: 'morgonrapport',
};

const BLOCKERANDE = [ETIKETTER.jobbar, ETIKETTER.klar, ETIKETTER.misslyckad];

export function valjIssue(issues, config) {
  return issues
    .filter((i) => config.repos.includes(i.repo))
    .filter((i) => i.author === config.agare) // bara Alis egna issues blir instruktioner
    .filter((i) => i.labels.includes(ETIKETTER.agent))
    .filter((i) => !i.labels.some((l) => BLOCKERANDE.includes(l)))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.number - b.number)[0] ?? null;
}

// Dirigenten håller låset under hela jobbet och kör ett jobb i taget.
// Ett issue med agent-jobbar som syns när låset är taget är därför strandat.
export function strandadeJobb(issues, config) {
  return issues.filter((i) => config.repos.includes(i.repo) && i.labels.includes(ETIKETTER.jobbar));
}

export function grenNamn(issue) {
  const slug = issue.title.toLowerCase()
    .replace(/[åä]/g, 'a').replace(/ö/g, 'o')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `agent/${issue.number}-${slug || 'uppgift'}`;
}
