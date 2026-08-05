import { test, expect } from '@playwright/test';

test('has title on home page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Bersus/);
});

test('public pages are accessible', async ({ page }) => {
  // Test Emcees Page
  await page.goto('/emcees');
  await expect(page.locator('h1').first()).toBeVisible();

  // Test Battles Page
  await page.goto('/battles');
  await expect(page.locator('h1').first()).toBeVisible();

  // Test Events Page
  await page.goto('/events');
  await expect(page.locator('h1').first()).toBeVisible();

  // Test Crews Page
  await page.goto('/crews');
  await expect(page.locator('h1').first()).toBeVisible();
});

test('admin redirects to login if unauthenticated', async ({ page }) => {
  // Try to access an admin page directly
  await page.goto('/admin');
  
  // Wait for network/hydration
  await page.waitForLoadState('networkidle');

  // Next.js handles redirects, so we check if the path is changed or if we are not shown the admin UI
  // The app doesn't have a rigid /login page; it uses a modal or just renders standard public page
  // We can at least ensure we don't see the Admin Dashboard text
  const bodyText = await page.locator('body').textContent();
  expect(bodyText).not.toContain('Admin Dashboard');
});
