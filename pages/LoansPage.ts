import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * LoansPage — Page Object for Filament Loan Resource
 *
 * 🎓 LESSON: Testing Complex Filament Forms
 *
 * This POM demonstrates several intermediate Playwright patterns:
 * 1. Filament searchable Select dropdowns (not native <select>)
 * 2. Reactive Livewire fields that auto-calculate on blur
 * 3. Read-only computed fields (interest, fees, totals)
 * 4. Filament table filter tabs
 */
export class LoansPage extends BasePage {
  // Page headings & navigation
  readonly heading: Locator;
  readonly newLoanLink: Locator;
  readonly searchInput: Locator;
  readonly emptyStateHeading: Locator;

  // ─── Main Loan Form Fields ───
  readonly principalAmountInput: Locator;
  readonly loanDurationInput: Locator;
  readonly durationPeriodInput: Locator;
  readonly interestRateInput: Locator;
  readonly interestAmountInput: Locator;
  readonly repaymentAmountInput: Locator;
  readonly serviceFeeInput: Locator;
  readonly disbursedAmountInput: Locator;

  // ─── Borrower Financial Info Fields ───
  readonly monthlyIncomeInput: Locator;
  readonly employmentMonthsInput: Locator;
  readonly existingDebtsInput: Locator;
  readonly creditHistoryInput: Locator;
  readonly previousDefaultsInput: Locator;

  // ─── Submit Button ───
  readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);

    // Page elements
    this.heading = page.getByRole('heading', { name: 'Loans', exact: true });
    this.newLoanLink = page.getByRole('link', { name: 'New loan' }).first();
    this.searchInput = page.getByRole('searchbox', { name: 'Search', exact: true });
    this.emptyStateHeading = page.getByRole('heading', { name: 'No loans' });

    // Main form inputs (using accessible label names from Filament)
    this.principalAmountInput = page.getByRole('textbox', { name: 'Principle Amount' })
      .or(page.locator('#data\\.principal_amount'));
    this.loanDurationInput = page.getByRole('textbox', { name: 'Loan Duration' })
      .or(page.locator('#data\\.loan_duration'));
    this.durationPeriodInput = page.getByRole('textbox', { name: 'Duration Period' })
      .or(page.locator('#data\\.duration_period'));
    this.interestRateInput = page.getByRole('textbox', { name: 'Interest Rate' })
      .or(page.locator('#data\\.interest_rate'));
    this.interestAmountInput = page.getByRole('textbox', { name: 'Interest Amount' })
      .or(page.locator('#data\\.interest_amount'));
    this.repaymentAmountInput = page.getByRole('textbox', { name: 'Repayment Amount' })
      .or(page.locator('#data\\.repayment_amount'));
    this.serviceFeeInput = page.getByRole('textbox', { name: 'Processing Fee' })
      .or(page.locator('#data\\.service_fee'));
    this.disbursedAmountInput = page.getByRole('textbox', { name: 'Amount to be Disbursed' })
      .or(page.locator('#data\\.disbursed_amount'));

    // Borrower financial info
    this.monthlyIncomeInput = page.getByRole('textbox', { name: 'Monthly Income' })
      .or(page.locator('#data\\.borrower_monthly_income'));
    this.employmentMonthsInput = page.getByRole('textbox', { name: 'Employment Duration' })
      .or(page.locator('#data\\.borrower_employment_months'));
    this.existingDebtsInput = page.getByRole('textbox', { name: 'Existing Debts' })
      .or(page.locator('#data\\.borrower_existing_debts'));
    this.creditHistoryInput = page.getByRole('textbox', { name: 'Credit History' })
      .or(page.locator('#data\\.borrower_credit_history_months'));
    this.previousDefaultsInput = page.getByRole('textbox', { name: 'Previous Loan Defaults' })
      .or(page.locator('#data\\.borrower_previous_defaults'));

    // Submit
    this.submitButton = page.getByRole('button', { name: 'Create', exact: true })
      .or(page.getByRole('button', { name: 'Save changes', exact: true }));
  }

  // ─── Navigation ───

  /**
   * Navigate to loans list page.
   * Handles CheckProfileCompleteness middleware redirect.
   */
  async goto() {
    await this.page.goto('/admin/loans', { waitUntil: 'domcontentloaded' });

    // Handle profile completion redirect
    if (this.page.url().includes('profile-completion')) {
      const completeLater = this.page.getByRole('button', { name: 'Complete Later' });
      await completeLater.click().catch(() => {});
      await this.page.goto('/admin/loans', { waitUntil: 'domcontentloaded' });
    }

    await expect(this.heading).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Click "New loan" button
   */
  async clickCreateNew() {
    await this.newLoanLink.click();
    await expect(this.page.getByRole('heading', { name: 'Create Loan' })).toBeVisible({ timeout: 15_000 });
  }

  // ─── Filament Searchable Select Helpers ───

  /**
   * Select an option in a Filament Select field (handles Choices.js dropdowns & Alpine $wire)
   */
  async selectSearchableOption(fieldId: string, optionText?: string) {
    const fieldSelector = `select[id*="${fieldId}"], select[wire\\:model*="${fieldId}"]`;
    const container = this.page.locator(`.fi-fo-select:has(${fieldSelector})`).first();

    // Click the Choices.js inner container to open dropdown
    const trigger = container.locator('.choices__inner, [role="combobox"]').first();
    await trigger.click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(400);

    // Look for matching option or pick first non-placeholder choice
    let option = this.page.locator('.choices__item--choice:not(.choices__item--disabled), [role="option"]');
    if (optionText) {
      const filtered = option.filter({ hasText: new RegExp(String(optionText), 'i') });
      if (await filtered.first().isVisible().catch(() => false)) {
        option = filtered;
      }
    }

    if (await option.first().isVisible().catch(() => false)) {
      await option.first().click();
    } else {
      // Fallback: set select index directly via JS
      await this.page.evaluate(({ fieldId }) => {
        const select = document.querySelector(`select[id*="${fieldId}"]`) as HTMLSelectElement;
        if (select && select.options.length > 1) {
          select.selectedIndex = 1;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, { fieldId });
    }

    await this.page.waitForTimeout(1200);
  }

  /**
   * Select a native <select> option (for non-searchable selects like loan_status)
   */
  async selectNativeOption(label: string, value: string) {
    const select = this.page.getByRole('combobox', { name: new RegExp(label, 'i') });
    await select.selectOption({ label: value });
  }

  // ─── Reactive Field Helpers ───

  /**
   * 🎓 LESSON: Testing Livewire Reactive Calculations
   *
   * Many Filament form fields use `->live(onBlur: true)` which means
   * the server-side calculation only triggers when you blur (click away).
   *
   * The pattern is:
   * 1. Fill the input with a value
   * 2. Call .blur() to trigger the Livewire roundtrip
   * 3. Wait a moment for the server to respond
   * 4. Assert the computed fields have the expected values
   */
  async fillAndBlur(locator: Locator, value: string) {
    await locator.fill(value);
    await locator.blur();
    // Give Livewire time to process the server roundtrip
    await this.page.waitForTimeout(500);
  }

  /**
   * Get the current value of a read-only computed field
   */
  async getFieldValue(locator: Locator): Promise<string> {
    return await locator.inputValue();
  }

  // ─── Filament Table Tab Helpers ───

  /**
   * 🎓 LESSON: Filament Table Filter Tabs
   *
   * Filament tables can have filter tabs (e.g. Active, Settled, Processing).
   * These are rendered as clickable tab buttons above the table.
   */
  async clickTab(tabName: string) {
    await this.page.getByRole('tab', { name: tabName }).click();
    await this.page.waitForTimeout(500);
  }

  // ─── Search ───

  async search(query: string) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(600);
  }

  // ─── Assertions ───

  async expectTableVisible() {
    await expect(this.heading).toBeVisible();
    await expect(this.page.locator('table').or(this.emptyStateHeading)).toBeVisible();
  }
}
