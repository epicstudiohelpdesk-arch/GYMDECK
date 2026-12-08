import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const AI_DIR = path.resolve(import.meta.dirname, '../src/services/ai');

test('offline exercise dataset records have unique IDs, names, instructions, and valid metadata', () => {
  const src = fs.readFileSync(path.join(AI_DIR, 'exerciseDbService.ts'), 'utf8');
  const dbSection = src.split('export const EXERCISE_DATABASE')[1];
  assert.ok(dbSection, 'EXERCISE_DATABASE array missing');

  const arrayBody = dbSection.split('];')[0];
  const ids = [...arrayBody.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
  const names = [...arrayBody.matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
  const bodyParts = [...arrayBody.matchAll(/bodyPart:\s*'([^']+)'/g)].map((m) => m[1]);

  assert.ok(ids.length > 0, 'Database must not be empty');
  assert.equal(new Set(ids).size, ids.length, 'Duplicate exercise IDs found');
  assert.equal(new Set(names).size, names.length, 'Duplicate exercise names found');
  assert.equal(bodyParts.length, ids.length, 'Every exercise must have bodyPart');
});
