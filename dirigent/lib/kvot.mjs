// Kvotvakten och budgeten. Rena funktioner: de får tillstånd, config och
// klockslag och returnerar ett beslut eller ett nytt tillstånd.
import { stockholmTid, iFonster } from './tid.mjs';

export function tomtState() {
  return {
    datum: null, vecka: null, dagJobb: 0, veckaJobb: 0, pausTill: null,
    budgetNyckel: null, budgetAnvandUsd: 0,
  };
}

function budgetNyckel(config, nu) {
  const { datum, vecka } = stockholmTid(nu);
  if (config.budget.period === 'manad') return datum.slice(0, 7);
  if (config.budget.period === 'vecka') return vecka;
  return 'total';
}

export function uppdateraPerioder(state, config, nu) {
  const { datum, vecka } = stockholmTid(nu);
  const s = { ...tomtState(), ...state };
  if (s.datum !== datum) { s.datum = datum; s.dagJobb = 0; }
  if (s.vecka !== vecka) { s.vecka = vecka; s.veckaJobb = 0; }
  const nyckel = budgetNyckel(config, nu);
  if (s.budgetNyckel !== nyckel) { s.budgetNyckel = nyckel; s.budgetAnvandUsd = 0; }
  return s;
}

export function arNatt(nu, config) {
  return iFonster(stockholmTid(nu).hhmm, config.natt.start, config.natt.slut);
}

export function aterstaendeBudget(state, config, nu) {
  const s = uppdateraPerioder(state, config, nu);
  return Math.max(0, Math.round((config.budget.maxUsd - s.budgetAnvandUsd) * 100) / 100);
}

export function farStarta(state, config, nu) {
  const s = uppdateraPerioder(state, config, nu);
  if (s.pausTill && new Date(s.pausTill) > nu) return { ok: false, skal: `kvotpaus till ${s.pausTill}` };
  if (aterstaendeBudget(s, config, nu) <= 0) {
    return { ok: false, skal: `budgeten ${config.budget.maxUsd} dollar (${config.budget.period}) är förbrukad` };
  }
  if (s.veckaJobb >= config.veckaMax) return { ok: false, skal: `veckotaket ${config.veckaMax} är nått` };
  if (arNatt(nu, config)) {
    if (iFonster(stockholmTid(nu).hhmm, config.natt.sistaStart, config.natt.slut)) {
      return { ok: false, skal: `ingen ny start efter ${config.natt.sistaStart}` };
    }
    return { ok: true, skal: 'natt' };
  }
  if (s.dagJobb >= config.dagMax) return { ok: false, skal: `dagtaket ${config.dagMax} är nått` };
  return { ok: true, skal: 'dag' };
}

export function registreraStart(state, config, nu) {
  const s = uppdateraPerioder(state, config, nu);
  s.veckaJobb += 1;
  if (!arNatt(nu, config)) s.dagJobb += 1;
  return s;
}

export function registreraKostnad(state, config, nu, usd) {
  const s = uppdateraPerioder(state, config, nu);
  if (typeof usd === 'number' && Number.isFinite(usd)) {
    s.budgetAnvandUsd = Math.round((s.budgetAnvandUsd + usd) * 10000) / 10000;
  }
  return s;
}

export function sattKvotPaus(state, config, nu, aterstallning = null) {
  const till = aterstallning && aterstallning > nu
    ? aterstallning
    : new Date(nu.getTime() + config.kvotPausMin * 60000);
  return { ...uppdateraPerioder(state, config, nu), pausTill: till.toISOString() };
}
