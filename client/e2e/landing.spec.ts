import { test, expect } from '@playwright/test';

test.describe('Landing Page', () => {
  test('loads and shows AccessLoop branding', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('header')).toBeVisible();
  });

  test('navigates to login page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Log in');
    await expect(page).toHaveURL(/.*login/);
    await expect(page.locator('h1')).toContainText('Welcome back');
  });

  test('navigates to register page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Get started');
    await expect(page).toHaveURL(/.*register/);
    await expect(page.locator('h1')).toContainText('Create your account');
  });
});