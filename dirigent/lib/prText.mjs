// Titel och text för pull requests som dirigenten skapar.
// Agentens text är opålitlig: den får inte kunna stänga issues, förfalska testraden
// eller bryta sig ut ur sitt kodblock.
const MAX_SAMMANFATTNING = 5000;

export function prTitel(issue) {
  return `Agent: ${issue.title} (#${issue.number})`;
}

// Fyra mellanslag före varje rad gör texten till ett indenterat kodblock. Till skillnad
// från ``` går det inte att stänga blocket inifrån texten.
// En ensam vagnretur räknas också som radbrytning i markdown, så även den delar upp raderna.
function indentera(text) {
  return text.split(/\r\n|\r|\n/).map((rad) => `    ${rad}`).join('\n');
}

function sammanfattningBlock(sammanfattning) {
  let s = sammanfattning.trim();
  if (!s) return indentera('(ingen sammanfattning)');
  // Neutraliseras före kortning: "#12" blir "nr 12", så GitHub varken länkar eller stänger issues.
  s = s.replace(/#(\d+)/g, 'nr $1');
  const forkortad = s.length > MAX_SAMMANFATTNING;
  if (forkortad) s = s.slice(0, MAX_SAMMANFATTNING);
  return indentera(forkortad ? `${s}\n(förkortad)` : s);
}

export function prKropp({ issue, sammanfattning, testOk, testUtdrag }) {
  const rader = [
    `Fixes #${issue.number}`,
    '',
    '## Tester (körda av dirigenten, inte av agenten)',
    testOk ? 'Gröna.' : 'Röda. Därför är det här ett utkast.',
  ];
  if (!testOk) rader.push('', indentera(testUtdrag.slice(-3000)));
  rader.push(
    '',
    '## Sammanfattning från agenten (oformaterad text)',
    sammanfattningBlock(sammanfattning),
    '',
    '_Skapad av dirigenten på agentservern. Granska innan merge._',
  );
  return rader.join('\n');
}
