import { Page, Locator, expect } from '@playwright/test';

/**
 * BasePage — Shared page object for Filament Admin UI
 */
export class BasePage {
  readonly page: Page;
  readonly userMenuButton: Locator;
  readonly notificationsContainer: Locator;

  constructor(page: Page) {
    this.page = page;
    this.userMenuButton = page.locator('.fi-user-menu button').first();
    this.notificationsContainer = page.locator('.fi-no-notification');
  }

  /**
   * Navigate directly to a relative URL in the admin panel
   */
  async navigateTo(path: string) {
    await this.page.goto(path);
  }

  /**
   * Navigate via the Filament sidebar menu
   */
  async navigateViaSidebar(menuText: string) {
    await this.page.getByRole('link', { name: menuText, exact: true }).first().click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Perform logout via Filament topbar dropdown menu
   */
  async logout() {
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.userMenuButton).toBeVisible({ timeout: 15_000 });
    await this.userMenuButton.click();

    const signOutItem = this.page.getByRole('menuitem', { name: /sign out/i })
      .or(this.page.getByRole('button', { name: /sign out/i }))
      .or(this.page.locator('.fi-user-menu').getByText(/sign out/i));

    // Use Promise.all to handle click + navigation concurrently
    // The sign-out button submits a POST form which causes a full-page redirect
    await Promise.all([
      this.page.waitForURL(/\/admin\/login|:\d+\/?$/, { timeout: 30_000 }),
      signOutItem.first().click({ noWaitAfter: true }),
    ]);
  }

  /**
   * Assert a Filament success/info notification is visible
   */
  async expectNotification(messageText: string) {
    const notification = this.notificationsContainer.filter({ hasText: messageText });
    await expect(notification).toBeVisible({ timeout: 15_000 });
  }
}
