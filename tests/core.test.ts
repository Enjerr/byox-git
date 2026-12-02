import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryObjectStorage } from '../src/adapters/memory-store.ts';
import { computeLineDiff, formatUnifiedDiff } from '../src/core/diff.ts';
import { compressGitObject, decompressGitObject, hashGitObject } from '../src/core/objects.ts';
import { VcsEngine } from '../src/core/repository.ts';

test('content-addressable SHA-256 hash and zlib roundtrip work deterministically', () => {
  const h1 = hashGitObject('blob', 'hello world');
  const h2 = hashGitObject('blob', 'hello world');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);

  const compressed = compressGitObject('blob', 'hello world');
  const decoded = decompressGitObject(compressed);
  assert.equal(decoded.type, 'blob');
  assert.equal(decoded.payload, 'hello world');
});

test('vcs engine supports init, add, commit, branch, checkout, and diff', () => {
  const store = new MemoryObjectStorage();
  const vcs = new VcsEngine(store);
  vcs.init();

  store.writeWorkingFile('app.ts', 'const a = 1;\n');
  assert.deepEqual(vcs.status().untracked, ['app.ts']);
  vcs.add('app.ts');
  assert.deepEqual(vcs.status().staged, ['app.ts']);
  const c1 = vcs.commit('feat: initial app');

  vcs.createBranch('feature');
  vcs.checkout('feature');
  store.writeWorkingFile('app.ts', 'const a = 2;\nconst b = 3;\n');
  const diffText = vcs.diffWorking('app.ts');
  assert.ok(diffText.includes('-const a = 1;'));
  assert.ok(diffText.includes('+const a = 2;'));

  vcs.add('app.ts');
  const c2 = vcs.commit('feat: update app');
  assert.equal(vcs.log().length, 2);
  assert.equal(vcs.log()[0].hash, c2);
  assert.equal(vcs.log()[1].hash, c1);

  vcs.checkout('main');
  assert.equal(store.readWorkingFile('app.ts'), 'const a = 1;\n');
});

test('LCS line diff generates clean unified output', () => {
  const lines = computeLineDiff('a\nb\nc', 'a\nx\nc');
  const formatted = formatUnifiedDiff('demo.txt', lines);
  assert.ok(formatted.includes('-b'));
  assert.ok(formatted.includes('+x'));
});
