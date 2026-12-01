// Tolkar utdata från `claude -p --output-format json`.
// Formatet verifieras mot servern i uppgift 10. Ändras det är det bara den här filen som berörs.
const KVOT = /usage limit|limit reached|rate limit|quota/i;

export function hittaAterstallning(text) {
  let d = null;
  const epoch = text.match(/\b(1[7-9]\d{8})\b/);
  if (epoch) {
    d = new Date(Number(epoch[1]) * 1000);
  } else {
    const iso = text.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?Z/);
    if (iso) d = new Date(iso[0]);
  }
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

// Först hela stdout som JSON. Om det inte går: den första raden bakifrån som är ett JSON-objekt
// med is_error eller result. Så stör varningsrader före eller efter JSON-svaret inte tolkningen.
function tolkaData(stdout) {
  try {
    const o = JSON.parse(stdout.trim());
    if (o && typeof o === 'object') return o;
  } catch {
    // inte JSON som helhet, provar rad för rad nedan
  }
  const rader = stdout.split('\n').map((r) => r.trim()).filter(Boolean);
  for (let i = rader.length - 1; i >= 0; i--) {
    try {
      const o = JSON.parse(rader[i]);
      if (o && typeof o === 'object' && ('is_error' in o || 'result' in o)) return o;
    } catch {
      // inte JSON, fortsätt bakåt
    }
  }
  return null; // inte json, behandlas som fel nedan
}

export function tolkaClaude({ exitKod, stdout = '', stderr = '', avbrutenPga = null }) {
  if (avbrutenPga === 'timeout') return { typ: 'timeout', text: '' };
  if (avbrutenPga === 'nodstopp') return { typ: 'nodstopp', text: '' };

  const data = tolkaData(stdout);
  const text = typeof data?.result === 'string' ? data.result : stdout;
  // Kvotmeddelandet kan stå i stderr. Därför kollas både stdout och stderr.
  const kvotText = `${text}\n${stderr}`;

  if (KVOT.test(kvotText) && (data?.is_error || exitKod !== 0)) {
    return { typ: 'kvot', text: kvotText.trim(), aterstallning: hittaAterstallning(kvotText) };
  }
  if (data && data.is_error === false && exitKod === 0) {
    return { typ: 'ok', text, kostnadUsd: typeof data.total_cost_usd === 'number' ? data.total_cost_usd : null };
  }
  return { typ: 'fel', text: text.slice(-2000) };
}
