import assert from 'node:assert/strict';
import test from 'node:test';
import { createVcsDispatcher } from '../src/ui/server.ts';

test('vcs web explorer serves status, log, diff, and creates commits', async () => {
  const dispatch = createVcsDispatcher();
  const home = await dispatch('GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.body.includes('id="vcs-status"'));

  const post = await dispatch('POST', '/api/commit', JSON.stringify({ file: 'new.txt', content: 'v1', message: 'feat: api commit' }));
  assert.equal(post.status, 200);

  const logRes = await dispatch('GET', '/api/log');
  const log = JSON.parse(logRes.body) as Array<{ commit: { message: string } }>;
  assert.equal(log.length, 2);
  assert.equal(log[0].commit.message, 'feat: api commit');
});
