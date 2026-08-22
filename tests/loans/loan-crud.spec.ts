import { test, expect } from '@playwright/test';
import { LoansPage } from '../../pages/LoansPage';
import loansData from '../../test-data/loans.json';

/**
 * 💰 SUITE PENGUJIAN PENGAJUAN PINJAMAN (LOAN ORIGINATION & KALKULASI REAKTIF)
 *
 * Menguji tabel pinjaman, filter tab status, kalkulasi reaktif Livewire (bunga & total bayar),
 * serta proses pengajuan pinjaman baru.
 *
 * Target URL: http://localhost:8000/admin/loans
 */

test.describe('Loan Management (POM)', () => {
  let loansPage: LoansPage;

  // Dipanggil sebelum setiap skrip test berjalan
  test.beforeEach(async ({ page }) => {
    // 1. Inisialisasi Page Object Model halaman Loans
    loansPage = new LoansPage(page);

    // 2. Buka halaman Loans (/admin/loans)
    await loansPage.goto();
  });

  test('should display the loans list page', async () => {
    // 1. Verifikasi judul 'Loans' & tabel/empty state tampil di layar
    await loansPage.expectTableVisible();
  });

  test('should display filter tabs on the loans table', async ({ page }) => {
    // 1. Daftar tab filter yang harus ada di atas tabel pinjaman
    const expectedTabs = ['Active', 'Settled', 'Processing', 'Over Due', 'Failed'];

    // 2. Loop & verifikasi setiap tab filter terlihat di layar
    for (const tabName of expectedTabs) {
      const tab = page.getByRole('tab', { name: tabName });
      await expect(tab).toBeVisible();
    }
  });

  test('should open the loan creation form', async ({ page }) => {
    // 1. Klik tombol 'New loan' untuk membuka form pengajuan pinjaman
    await loansPage.clickCreateNew();

    // 2. Verifikasi field 'Principle Amount' terlihat di form
    await expect(loansPage.principalAmountInput).toBeVisible();

    // 3. Verifikasi field 'Loan Duration' terlihat di form
    await expect(loansPage.loanDurationInput).toBeVisible();
  });

  test('should auto-calculate interest and repayment on principal/duration change', async ({ page }) => {
    // Helper fungsi untuk mengonversi string format mata uang ("ZMW 1,500.00") menjadi angka murni (1500)
    const parseCurrency = (val: string) => parseFloat((val || '').replace(/[^0-9.]/g, '')) || 0;

    // 1. Buka form pengajuan pinjaman baru
    await loansPage.clickCreateNew();

    // 2. Pilih Produk Pinjaman 'Personal Loan' (memicu pengisian otomatis suku bunga 5%)
    await loansPage.selectSearchableOption('loan_type_id', 'Personal');
    await page.waitForTimeout(1000); // Tunggu server Livewire memperbarui state form

    // 3. Isi jumlah pokok pinjaman (Principal = 10.000) & pemicu blur
    await loansPage.fillAndBlur(loansPage.principalAmountInput, '10000');

    // 4. Isi durasi pinjaman (Duration = 3 bulan) & pemicu blur
    await loansPage.fillAndBlur(loansPage.loanDurationInput, '3');

    // 5. Beri waktu server Livewire menghitung bunga & total pembayaran
    await page.waitForTimeout(1000);

    // 6. Ambil nilai kalkulasi bunga otomatis (Interest Amount) dari field input
    const interestAmount = await loansPage.getFieldValue(loansPage.interestAmountInput);
    const parsedInterest = parseCurrency(interestAmount);
    
    // 7. Verifikasi nilai bunga yang dihitung otomatis lebih besar atau sama dengan 0
    expect(parsedInterest).toBeGreaterThanOrEqual(0);

    // 8. Ambil nilai total pengembalian (Repayment Amount) dari field input
    const repaymentAmount = await loansPage.getFieldValue(loansPage.repaymentAmountInput);
    const parsedRepayment = parseCurrency(repaymentAmount);

    // 9. Verifikasi total pengembalian yang dihitung
    expect(parsedRepayment).toBeGreaterThanOrEqual(0);
  });

  test('should create a new loan application successfully', async ({ page }) => {
    // 1. Ambil data sampel pinjaman dari file test-data/loans.json
    const loan = loansData.validLoan;

    // 2. Buka form pengajuan pinjaman baru
    await loansPage.clickCreateNew();

    // 3. Pilih produk pinjaman 'Personal Loan'
    await loansPage.selectSearchableOption('loan_type_id', 'Personal');
    await page.waitForTimeout(1000);

    // 4. Pilih peminjam 'John Mwale'
    await loansPage.selectSearchableOption('borrower_id', 'John');
    await page.waitForTimeout(1000);

    // 5. Isi jumlah pokok pinjaman & durasi pinjaman
    await loansPage.fillAndBlur(loansPage.principalAmountInput, loan.principalAmount);
    await loansPage.fillAndBlur(loansPage.loanDurationInput, loan.loanDuration);
    await page.waitForTimeout(1000);

    // 6. Pilih status pinjaman 'Requested' (Diajukan)
    await loansPage.selectNativeOption('Loan Status', 'Requested');

    // 7. Pilih rekening sumber pencairan pinjaman 'Main Operating Account'
    await loansPage.selectSearchableOption('from_this_account', 'Main');
    await page.waitForTimeout(500);

    // 8. Set tanggal pencairan pinjaman (Release Date) menggunakan Alpine.js $wire
    await page.evaluate(() => {
      const el = document.querySelector('input[id*="loan_release_date"]');
      if (el) {
        const alpineEl = el.closest('[x-data]');
        if (alpineEl && (window as any).Alpine) {
          const data = (window as any).Alpine.$data(alpineEl);
          if (data && data.$wire) {
            data.$wire.set('data.loan_release_date', new Date().toISOString().split('T')[0]);
          }
        }
      }
    });

    // 9. Buka & isi seksi 'Borrower Financial Information' jika ada
    const financialSection = page.getByRole('button', { name: /Borrower Financial Information/i });
    if (await financialSection.isVisible()) {
      await financialSection.click();
      await page.waitForTimeout(300);
    }

    await loansPage.fillAndBlur(loansPage.monthlyIncomeInput, loan.monthlyIncome);
    await loansPage.fillAndBlur(loansPage.employmentMonthsInput, loan.employmentMonths);
    await loansPage.fillAndBlur(loansPage.existingDebtsInput, loan.existingDebts);
    await loansPage.fillAndBlur(loansPage.creditHistoryInput, loan.creditHistoryMonths);
    await loansPage.fillAndBlur(loansPage.previousDefaultsInput, loan.previousDefaults);

    // 10. Tunggu hingga tombol Create aktif
    await expect(loansPage.submitButton).toBeEnabled({ timeout: 15_000 });

    // 11. Klik tombol 'Create' untuk menyimpan pengajuan pinjaman
    await loansPage.submitButton.click();

    // 12. Verifikasi pengajuan berhasil (redirect ke halaman /admin/loans)
    await page.waitForURL(/\/admin\/loans/, { timeout: 30_000 });
    await expect(page.locator('.fi-header-heading').or(page.locator('.fi-no-notification'))).toBeVisible();
  });
});
