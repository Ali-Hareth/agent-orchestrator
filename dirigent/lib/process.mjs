// Kör ett kommando med valfri tidsgräns och nödstoppsvakt.
// Returnerar alltid, kastar aldrig: anroparen avgör vad ett fel betyder.
import { spawn } from 'node:child_process';

export function kor(kommando, argument, { cwd, env, timeoutMs = 0, avbryt = null, indata = null } = {}) {
  return new Promise((resolve) => {
    // detached: barnet blir ledare för en egen processgrupp. Den riktiga claude-processen
    // startar egna barnprocesser (MCP-servrar, bash) som kan hålla stdout öppet efter att
    // claude själv dött, och då kommer 'close' aldrig. Därför stoppar vi hela gruppen.
    const barn = spawn(kommando, argument, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'], detached: true });
    // setEncoding låter Node hantera UTF-8-tecken som delas mellan två chunkar.
    barn.stdout.setEncoding('utf8');
    barn.stderr.setEncoding('utf8');
    let stdout = '';
    let stderr = '';
    let avbrutenPga = null;
    let klar = false;
    let kollar = false;
    let sigkillTimer = null;
    barn.stdout.on('data', (d) => { stdout += d; });
    barn.stderr.on('data', (d) => { stderr += d; });

    // Gruppen kan vara borta redan (ESRCH). Det är inget fel vi bryr oss om här.
    const doda = (signal) => {
      try {
        process.kill(-barn.pid, signal);
      } catch {
        // gruppen finns inte längre
      }
    };
    const stoppa = (orsak) => {
      if (avbrutenPga) return;
      avbrutenPga = orsak;
      doda('SIGTERM');
      sigkillTimer = setTimeout(() => doda('SIGKILL'), 5000);
      sigkillTimer.unref();
    };
    const timer = timeoutMs ? setTimeout(() => stoppa('timeout'), timeoutMs) : null;
    // En ny kontroll startas inte medan den föregående pågår, så en långsam vakt staplas inte.
    const vakt = avbryt
      ? setInterval(async () => {
        if (kollar) return;
        kollar = true;
        try {
          if (await avbryt.kontroll()) stoppa('nodstopp');
        } catch {
          // en vakt som inte kan kolla (t.ex. GitHub nere) ska inte döda jobbet
        } finally {
          kollar = false;
        }
      }, avbryt.intervallMs ?? 60000)
      : null;

    const klart = (exitKod) => {
      if (klar) return;
      klar = true;
      clearTimeout(timer);
      clearInterval(vakt);
      clearTimeout(sigkillTimer);
      resolve({ exitKod, stdout, stderr, avbrutenPga });
    };
    // Ett error-event (t.ex. EMFILE) kan komma utan close, så vi resolvar även där.
    barn.on('error', (fel) => { stderr += String(fel); klart(-1); });
    barn.on('close', (exitKod) => klart(exitKod ?? -1));
    barn.stdin.on('error', () => {}); // processen kan stänga stdin innan vi skrivit klart
    barn.stdin.end(indata ?? undefined);
  });
}
