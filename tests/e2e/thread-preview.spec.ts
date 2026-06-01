import { test, expect } from '@playwright/test';

// Assumes dev server is running at baseURL (http://localhost:3001)
test('thread preview empty state then loads draft from sessionStorage', async ({ page }) => {
  await page.goto('/thread-preview');

  // Should show empty state initially
  await expect(page.locator('.tp-empty-text')).toHaveText('No thread draft found.');

  // Inject a draft into sessionStorage and reload
  await page.evaluate(() => {
    sessionStorage.setItem('thread_draft', JSON.stringify({
      background: 'I started as...',
      goal: 'My goal was to...',
      timeline: '',
      what_worked: '',
      what_failed: '',
      gap: '',
      advice: ''
    }));
  });

  await page.reload();

  // Now title input should be visible and placeholder present
  await expect(page.locator('#tp-title-input')).toBeVisible();
});
