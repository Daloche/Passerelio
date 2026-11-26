// Construit puis démarre l'application et ouvre le navigateur. Fermer la fenêtre arrête le serveur.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const web = fileURLToPath(new URL('../apps/web', import.meta.url));
const port = Number(process.env.PASSERELIO_PORT ?? 3210);
const url = `http://127.0.0.1:${port}`;
const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
process.env.NEXT_TELEMETRY_DISABLED = '1';

console.log('Préparation de Passerelio…');
const build = spawnSync(process.execPath, [require.resolve('next/dist/bin/next'), 'build'], { cwd: web, encoding: 'utf8' });
if (build.status !== 0) {
  console.error(build.stdout, build.stderr, `\nLa préparation a échoué. Dossier : ${root}`);
  process.exit(1);
}

const next = require('next');
const app = next({ dev: false, dir: web, hostname: '127.0.0.1', port });
await app.prepare();
const handle = app.getRequestHandler();

createServer((request, response) => handle(request, response))
  .on('error', (error) => {
    console.error(error.code === 'EADDRINUSE'
      ? `Le port ${port} est déjà pris : Passerelio tourne peut-être déjà. Ouvrez ${url}`
      : error.message);
    process.exit(1);
  })
  .listen(port, '127.0.0.1', () => {
    console.log(`\nPasserelio est prêt : ${url}\nFermez cette fenêtre pour l'arrêter.`);
    if (process.env.PASSERELIO_NO_BROWSER) return;
    const [command, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(command, args, { detached: true, stdio: 'ignore' }).unref();
  });
