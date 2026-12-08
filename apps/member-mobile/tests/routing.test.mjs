import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const APP_DIR = path.resolve(import.meta.dirname, '../app');

test('all details and onboarding screens are registered and export default components', () => {
  for (const group of ['details', '(onboarding)']) {
    const dir = path.join(APP_DIR, group);
    const layoutSrc = fs.readFileSync(path.join(dir, '_layout.tsx'), 'utf8');
    const registered = new Set(
      [...layoutSrc.matchAll(/<Stack\.Screen\s+name="([^"]+)"/g)].map((m) => m[1])
    );

    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx');

    for (const file of files) {
      const routeName = file.replace(/\.tsx$/, '');
      assert.ok(
        registered.has(routeName),
        `Unregistered route ${group}/${routeName}`
      );
      const src = fs.readFileSync(path.join(dir, file), 'utf8');
      const hasDefaultExport =
        /export\s+default\b/.test(src) || /export\s*\{\s*default\s*\}/.test(src);
      assert.ok(hasDefaultExport, `Missing default export in ${group}/${file}`);
    }
  }
});

test('root index enforces onboarding guard before entering main tabs', () => {
  const indexSrc = fs.readFileSync(path.join(APP_DIR, 'index.tsx'), 'utf8');
  assert.match(indexSrc, /!isOnboarded/);
  assert.match(indexSrc, /\/\(onboarding\)\/setup/);
});
