import { expect, test } from '@playwright/test';
import { createVcsServer } from '../../src/ui/server.ts';

test('vcs web explorer displays status and commit log', async ({ page }) => {
  const server = createVcsServer();
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Invalid port');
    }
    await page.goto(`http://127.0.0.1:${addr.port}/`);
    await expect(page.locator('#vcs-status')).toContainText('Branch: main');
    await expect(page.locator('#commit-log')).toBeVisible();
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
});
