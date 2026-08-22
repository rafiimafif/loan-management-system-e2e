import { Page, expect } from '@playwright/test';

/**
 * Filament UI Helper Utilities
 *
 * Filament (the admin panel framework) has specific UI patterns:
 * - Notifications that slide in from the top-right
 * - Modal dialogs for confirmations
 * - Tables with search, filters, and bulk actions
 * - Forms with Livewire-powered reactivity
 *
 * These helpers make it easy to interact with those patterns
 * without repeating selectors everywhere.
 */

/**
 * Wait for and verify a Filament notification (toast message).
 *
 * Filament shows notifications in the top-right corner.
 * They have a title and optionally a body text.
 *
 * WHY: After creating/updating/deleting a record, Filament shows
 * a success notification. We need to verify it appeared.
 */
export async function expectNotification(page: Page, text: string) {
  const notification = page.locator('.fi-no-notification')
    .filter({ hasText: text });
  await expect(notification).toBeVisible({ timeout: 10_000 });
}

/**
 * Search in a Filament table.
 *
 * Filament tables have a search input at the top.
 * Typing triggers a Livewire request that filters results.
 *
 * WHY: We need to wait for the Livewire response after typing,
 * not just type and immediately check results.
 */
export async function searchInTable(page: Page, searchText: string) {
  const searchInput = page.getByPlaceholder('Search');
  await searchInput.fill(searchText);
  // Wait for Livewire to process the search (table body updates)
  await page.waitForLoadState('networkidle');
}

/**
 * Get the count of rows in a Filament table.
 *
 * WHY: Useful for asserting that search/filter reduced results,
 * or that a new record appeared.
 */
export async function getTableRowCount(page: Page): Promise<number> {
  const rows = page.locator('table tbody tr').filter({
    hasNot: page.locator('.fi-ta-empty-state'), // Exclude "no records" row
  });
  return await rows.count();
}

/**
 * Click a Filament table action button on a specific row.
 *
 * Filament tables have action buttons (view, edit, delete) on each row.
 *
 * @param rowText - Text to identify the row (e.g., borrower name)
 * @param actionName - The action label (e.g., 'Edit', 'View', 'Delete')
 */
export async function clickTableAction(
  page: Page,
  rowText: string,
  actionName: string,
) {
  const row = page.locator('table tbody tr').filter({ hasText: rowText });
  await row.getByRole('link', { name: actionName }).or(
    row.getByRole('button', { name: actionName })
  ).click();
}

/**
 * Confirm a Filament modal dialog.
 *
 * When deleting a record, Filament shows a confirmation modal.
 * This clicks the confirm button.
 */
export async function confirmModal(page: Page) {
  const modal = page.locator('.fi-modal');
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Confirm' }).click();
}

/**
 * Navigate to a Filament resource page via the sidebar.
 *
 * @param label - The sidebar menu item text (e.g., 'Borrowers', 'Loans')
 */
export async function navigateTo(page: Page, label: string) {
  await page.getByRole('link', { name: label, exact: true }).first().click();
  await page.waitForLoadState('networkidle');
}
