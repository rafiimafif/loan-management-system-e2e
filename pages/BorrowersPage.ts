import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * BorrowersPage — Page Object for Filament Borrower Resource
 * (List, Search, Create, Edit)
 */
export class BorrowersPage extends BasePage {
  readonly heading: Locator;
  readonly newBorrowerLink: Locator;
  readonly searchInput: Locator;
  readonly tableRows: Locator;
  readonly emptyStateHeading: Locator;

  // Form Inputs — matching Filament v3 accessible labels
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly genderSelect: Locator;
  readonly dobInput: Locator;
  readonly occupationSelect: Locator;
  readonly nationalIdInput: Locator;
  readonly phoneInput: Locator;
  readonly emailInput: Locator;
  readonly addressInput: Locator;
  readonly cityInput: Locator;
  readonly provinceInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Borrowers', exact: true });
    this.newBorrowerLink = page.getByRole('link', { name: 'New borrower' }).first();
    this.searchInput = page.getByRole('searchbox', { name: 'Search', exact: true });
    this.tableRows = page.locator('table.fi-ta-table tbody tr');
    this.emptyStateHeading = page.getByRole('heading', { name: 'No borrowers' });

    // Precise Form inputs using Filament accessibility names
    this.firstNameInput = page.getByRole('textbox', { name: 'First Name*' })
      .or(page.locator('input[wire\\:model="data.first_name"]'));

    this.lastNameInput = page.getByRole('textbox', { name: 'Last Name*' })
      .or(page.locator('input[wire\\:model="data.last_name"]'));

    this.genderSelect = page.getByRole('combobox', { name: 'Gender*' })
      .or(page.locator('select[wire\\:model="data.gender"]'));

    this.dobInput = page.getByRole('textbox', { name: 'Date of Birth*' })
      .or(page.locator('input[wire\\:model="data.dob"]'));

    this.occupationSelect = page.getByRole('combobox', { name: 'Occupation*' })
      .or(page.locator('select[wire\\:model="data.occupation"]'));

    this.nationalIdInput = page.getByRole('textbox', { name: 'National ID*' })
      .or(page.locator('input[wire\\:model="data.identification"]'));

    this.phoneInput = page.getByRole('textbox', { name: 'Phone number*' })
      .or(page.locator('input[wire\\:model="data.mobile"]'));

    this.emailInput = page.getByRole('textbox', { name: 'Email address' })
      .or(page.locator('input[wire\\:model="data.email"]'));

    this.addressInput = page.getByRole('textbox', { name: 'Address*' })
      .or(page.locator('input[wire\\:model="data.address"]'));

    this.cityInput = page.getByRole('textbox', { name: 'City*' })
      .or(page.locator('input[wire\\:model="data.city"]'));

    this.provinceInput = page.getByRole('textbox', { name: 'Province*' })
      .or(page.locator('input[wire\\:model="data.province"]'));

    this.submitButton = page.getByRole('button', { name: 'Create', exact: true })
      .or(page.getByRole('button', { name: 'Save changes', exact: true }));
  }

  /**
   * Navigate to borrowers page directly.
   * Handles the CheckProfileCompleteness middleware redirect gracefully.
   */
  async goto() {
    await this.page.goto('/admin/borrowers', { waitUntil: 'domcontentloaded' });

    // Handle profile completion redirect (Filament middleware may intercept)
    if (this.page.url().includes('profile-completion')) {
      const completeLater = this.page.getByRole('button', { name: 'Complete Later' });
      await completeLater.click().catch(() => {});
      await this.page.goto('/admin/borrowers', { waitUntil: 'domcontentloaded' });
    }

    await expect(this.heading).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Click "New borrower" button
   */
  async clickCreateNew() {
    await this.newBorrowerLink.click();
  }

  /**
   * Search in the Filament table
   */
  async search(query: string) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(600);
  }

  /**
   * Assert borrower list page loaded
   */
  async expectTableVisible() {
    await expect(this.heading).toBeVisible();
    await expect(this.page.locator('table').or(this.emptyStateHeading)).toBeVisible();
  }
}
