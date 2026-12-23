// Single-link Vercel build: bundles frontend at "/" and admin at "/admin" into root dist/.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { APPS, ROOT, appPath, run } from './lib.mjs';

for (const app of APPS) {
  // Always sync deps on Vercel so cached node_modules never miss newly added packages.
  if (process.env.VERCEL || !existsSync(appPath(app, 'node_modules'))) {
    console.log(`\nInstalling ${app} dependencies...`);
    const args = app === 'backend'
      ? ['ci', '--omit=dev', '--no-audit', '--no-fund']
      : ['ci', '--include=dev', '--no-audit', '--no-fund'];
    await run('npm', args, { cwd: appPath(app) });
  }
}

console.log('\nBuilding main website (/)...');
await run('npm', ['run', 'build'], { cwd: appPath('frontend') });

console.log('\nBuilding admin panel (/admin)...');
await run('npm', ['run', 'build'], {
  cwd: appPath('admin'),
  env: { ...process.env, VITE_BASE_PATH: '/admin/' },
});

const outDir = appPath('dist');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(appPath('frontend', 'dist'), outDir, { recursive: true });
cpSync(appPath('admin', 'dist'), appPath('dist', 'admin'), { recursive: true });

console.log(`\nCombined Vercel output ready in ${outDir} (/ and /admin).`);
