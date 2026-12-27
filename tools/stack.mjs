// A throwaway local backend built from a copy of the app's amplify.jsonc and migrations. The developer's own local
// database is never touched: this one has its own folder, its own container and volume, and is destroyed afterwards.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** JSON with comments, as amplify.jsonc is written. Strings are left alone. */
export const parseJsonc = (text) =>
  JSON.parse(text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, string) => string ?? ''));

export function startStack(appDir) {
  const config = join(appDir, 'amplify.jsonc');
  if (!existsSync(config) || !existsSync(join(appDir, 'migrations'))) throw new Error(`${appDir} has no amplify.jsonc and migrations/`);
  const { name, backend } = parseJsonc(readFileSync(config, 'utf8'));
  const dir = mkdtempSync(join(tmpdir(), 'rt-gate-'));
  const aws = (...args) => spawnSync('aws', ['amplifygen3', 'local', ...args], {
    cwd: dir, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, AWS_AMPLIFY_LINT_PULL: '1' },
  });
  const stop = () => {
    aws('destroy', '--yes');
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    writeFileSync(join(dir, 'amplify.jsonc'), JSON.stringify({ name, backend }));
    cpSync(join(appDir, 'migrations'), join(dir, 'migrations'), { recursive: true });
    const up = aws('run');
    if (up.status !== 0) throw new Error(`aws amplifygen3 local run failed: ${`${up.stdout}${up.stderr}`.slice(-800)}`);
    const local = JSON.parse(readFileSync(join(dir, 'amplify.local.json'), 'utf8'));
    // The throwaway database password lives only in the local container; it is read here and never printed.
    const env = execFileSync('docker', ['inspect', '-f', '{{range .Config.Env}}{{println .}}{{end}}', `amplify_${local.project.name}`], { encoding: 'utf8' });
    const at = new URL(local.local.db_url);
    return {
      url: local.local.endpoint,
      db: { host: at.hostname, port: Number(at.port), user: at.username, database: at.pathname.slice(1), password: env.match(/^POSTGRES_PASSWORD=(.*)$/m)?.[1] },
      lint: `${up.stdout}${up.stderr}`.split('\n').filter((l) => l.includes('"warning"')).map((l) => JSON.parse(l).warning),
      stop,
    };
  } catch (e) {
    stop();
    throw e;
  }
}
