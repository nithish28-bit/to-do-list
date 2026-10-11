// @ts-check
const { test, expect } = require('@playwright/test');

/**
 * Playwright E2E test for TaskFlow Settings page.
 *
 * Steps:
 *   1. Go to the login page (/login).
 *   2. Fill in Organization Slug, Email, and Password.
 *   3. Click "Sign In" and verify redirect to the dashboard.
 *   4. Navigate to the Settings page from the sidebar.
 *   5. Verify the current organization name is visible.
 *   6. Change the Organization Name to "bcdtechnologies-updated".
 *   7. Click "Save Changes" and verify success.
 */

const BASE_URL = 'http://localhost:5173';

// ── Credentials ──────────────────────────────────────────────
const ORG_SLUG = 'bcdtechnologies121';
const EMAIL = 'bcdtechnol@gmail.com';
const PASSWORD = 'bcd23456';  // <-- replace with the actual password

test.describe('TaskFlow – Settings Update Flow', () => {

  test('should login, navigate to Settings, update org name, and save', async ({ page }) => {
    // ── Step 1: Go to the login page ──
    await page.goto(`${BASE_URL}/login`);
    await expect(page).toHaveURL(/\/login/);

    // Verify the login form is visible
    await expect(page.locator('h1', { hasText: 'Welcome back' })).toBeVisible();

    // ── Step 2: Fill in the login form ──
    await page.fill('#login-org', ORG_SLUG);
    await page.fill('#login-email', EMAIL);
    await page.fill('#login-password', PASSWORD);

    // ── Step 3: Click "Sign In" and verify dashboard redirect ──
    // Intercept the login API response to diagnose failures
    const [response] = await Promise.all([
      page.waitForResponse(resp => resp.url().includes('/auth/login'), { timeout: 15000 }),
      page.click('button[type="submit"]:has-text("Sign In")'),
    ]);

    // If login API returned an error, fail fast with a clear message
    if (!response.ok()) {
      const body = await response.json().catch(() => ({}));
      throw new Error(`Login API failed (${response.status()}): ${JSON.stringify(body.detail || body)}`);
    }

    // Wait for navigation to dashboard
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });

    // Verify the welcome message includes the user's name
    await expect(
      page.locator('h1', { hasText: 'Welcome back, nithish' })
    ).toBeVisible({ timeout: 10000 });

    // ── Step 4: Navigate to Settings via the sidebar ──
    // First, open the sidebar if it's collapsed (look for the hamburger button)
    const hamburgerButton = page.locator('button[aria-label="Open menu"]');
    if (await hamburgerButton.isVisible()) {
      await hamburgerButton.click();
      // Wait for sidebar to slide in
      await page.waitForTimeout(500);
    }

    // Click the Settings link in the sidebar
    const settingsLink = page.locator('a[href="/settings"]', { hasText: 'Settings' });
    await expect(settingsLink).toBeVisible({ timeout: 5000 });
    await settingsLink.click();

    // Verify we're on the Settings page
    await expect(page).toHaveURL(/\/settings/, { timeout: 10000 });
    await expect(
      page.locator('h1', { hasText: 'Settings' })
    ).toBeVisible({ timeout: 10000 });

    // Close the sidebar so it doesn't overlap the form
    const closeMenuButton = page.locator('button[aria-label="Close menu"], button:has-text("Close Menu")');
    if (await closeMenuButton.first().isVisible()) {
      await closeMenuButton.first().click();
      await page.waitForTimeout(400); // wait for slide-out animation
    }

    // ── Step 5: Verify the current organization name is visible ──
    const orgNameInput = page.locator('input').first();
    await expect(orgNameInput).toBeVisible({ timeout: 10000 });

    // The input should have a non-empty value (the current org name)
    const currentName = await orgNameInput.inputValue();
    expect(currentName.length).toBeGreaterThan(0);
    console.log(`Current organization name: "${currentName}"`);

    // ── Step 6: Change the Organization Name ──
    await orgNameInput.clear();
    await orgNameInput.fill('bcdtechnologies-updated');

    // Verify the input now has the new value
    await expect(orgNameInput).toHaveValue('bcdtechnologies-updated');

    // ── Step 7: Click "Save Changes" ──
    const saveButton = page.locator('button[type="submit"]', { hasText: 'Save Changes' });
    await expect(saveButton).toBeVisible();
    await saveButton.click();

    // Wait for the save operation and verify success toast
    await expect(
      page.locator('text=Settings saved')
    ).toBeVisible({ timeout: 10000 });

    console.log('✅ Settings update flow completed successfully!');
  });
});
