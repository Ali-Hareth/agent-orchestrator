// Stockholmstid. Alla beslut om fönster och tak görs i svensk tid,
// oavsett vilken tidszon datorn som kör råkar ha.
const FORMAT = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function stockholmTid(nu) {
  const d = Object.fromEntries(
    FORMAT.formatToParts(nu).filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]),
  );
  const datum = `${d.year}-${d.month}-${d.day}`;
  return { datum, hhmm: `${d.hour}:${d.minute}`, vecka: isoVecka(datum) };
}

export function isoVecka(datum) {
  const [ar, manad, dag] = datum.split('-').map(Number);
  const t = new Date(Date.UTC(ar, manad - 1, dag));
  const veckodag = t.getUTCDay() || 7; // måndag 1, söndag 7
  t.setUTCDate(t.getUTCDate() + 4 - veckodag); // torsdagen i veckan avgör året
  const arStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const nr = Math.ceil(((t - arStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-V${String(nr).padStart(2, '0')}`;
}

// "HH:MM" jämförs som text, vilket fungerar eftersom formatet har fast längd.
export function iFonster(hhmm, start, slut) {
  return start <= slut ? hhmm >= start && hhmm < slut : hhmm >= start || hhmm < slut;
}
