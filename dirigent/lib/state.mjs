// Tillstånd på disk: state.json för kvotvakten, korningar.jsonl för morgonrapporten.
import { readFile, writeFile, appendFile, mkdir, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tomtState } from './kvot.mjs';

export function standardSokvagar(hem) {
  const tillstand = join(hem, 'dirigent-tillstand');
  return {
    state: join(tillstand, 'state.json'),
    korningar: join(tillstand, 'korningar.jsonl'),
    loggar: join(tillstand, 'loggar'),
    arbete: join(hem, 'arbete'),
    pausFil: join(hem, 'PAUS'),
  };
}

export async function lasState(fil) {
  try {
    return { ...tomtState(), ...JSON.parse(await readFile(fil, 'utf8')) };
  } catch {
    return tomtState();
  }
}

// Skriv till en temporär fil och byt namn: en krasch mitt i lämnar aldrig en halv fil.
// Filnamnet innehåller pid så att två processer som sparar samtidigt inte kolliderar.
export async function sparaState(fil, state) {
  await mkdir(dirname(fil), { recursive: true });
  const tillfallig = `${fil}.${process.pid}.tmp`;
  await writeFile(tillfallig, JSON.stringify(state, null, 2));
  await rename(tillfallig, fil);
}

export async function loggaKorning(fil, rad) {
  await mkdir(dirname(fil), { recursive: true });
  await appendFile(fil, `${JSON.stringify(rad)}\n`);
}

// En trasig rad (t.ex. halvskriven vid krasch) hoppas över i stället för att förstöra resten.
export async function lasKorningar(fil, sedan) {
  let text;
  try {
    text = await readFile(fil, 'utf8');
  } catch {
    return [];
  }
  const korningar = [];
  for (const rad of text.split('\n').filter(Boolean)) {
    try {
      const k = JSON.parse(rad);
      if (new Date(k.start) >= sedan) korningar.push(k);
    } catch {
      // trasig rad, hoppa över
    }
  }
  return korningar;
}
