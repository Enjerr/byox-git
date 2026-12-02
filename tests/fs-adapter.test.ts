import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { FsObjectStorage } from '../src/adapters/fs-store.ts';
import { VcsEngine } from '../src/core/repository.ts';

test('fs adapter persists objects, index, and commits inside .byoxgit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'byox-git-test-'));
  try {
    const store = new FsObjectStorage(dir);
    const vcs = new VcsEngine(store);
    vcs.init();
    store.writeWorkingFile('hello.txt', 'hello fs\n');
    vcs.add('hello.txt');
    const commitHash = vcs.commit('feat: fs commit');

    const reloaded = new VcsEngine(new FsObjectStorage(dir));
    const log = reloaded.log();
    assert.equal(log.length, 1);
    assert.equal(log[0].hash, commitHash);
    assert.equal(log[0].commit.message, 'feat: fs commit');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
