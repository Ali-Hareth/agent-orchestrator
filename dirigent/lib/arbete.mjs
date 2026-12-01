// Arbetsytor är kloner för enskilda jobb. De sparas en vecka för felsökning.
import { readdir, lstat, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function rensaGamlaArbetsytor(mapp, nu, dagar) {
  await mkdir(mapp, { recursive: true });
  const grans = nu.getTime() - dagar * 86400000;
  const borta = [];
  for (const namn of await readdir(mapp)) {
    const sokvag = join(mapp, namn);
    // lstat: åldern gäller själva posten, inte en länks mål. En post som inte går att läsa
    // eller ta bort hoppas över så att resten ändå rensas.
    try {
      if ((await lstat(sokvag)).mtimeMs < grans) {
        await rm(sokvag, { recursive: true, force: true });
        borta.push(sokvag);
      }
    } catch {
      // posten går inte att läsa eller ta bort, fortsätt med nästa
    }
  }
  return borta;
}
