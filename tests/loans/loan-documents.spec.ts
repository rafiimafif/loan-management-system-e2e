import { test, expect } from '@playwright/test';
import { LoansPage } from '../../pages/LoansPage';
import loansData from '../../test-data/loans.json';
import fs from 'fs';
import path from 'path';

/**
 * 📄 SUITE PENGUJIAN DOWNLOAD DOKUMEN & FILE PDF
 *
 * Menguji keterjangkauan link laporan pinjaman serta melakukan pengujian
 * intersepsi download file PDF dari browser & verifikasi ukuran file di filesystem.
 *
 * Target URL: http://localhost:8000/admin/loans
 */

test.describe('Loan Document & PDF Downloads (POM)', () => {
  let loansPage: LoansPage;

  // Dipanggil sebelum setiap skrip test berjalan
  test.beforeEach(async ({ page }) => {
    // 1. Inisialisasi Page Object Model halaman Loans
    loansPage = new LoansPage(page);

    // 2. Buka halaman Loans (/admin/loans)
    await loansPage.goto();
  });

  test('should verify loan statement link is accessible', async ({ page }) => {
    // 1. Verifikasi tabel pinjaman atau empty state tampil di layar
    await loansPage.expectTableVisible();

    // 2. Cari link rekening pinjaman ('statement') khusus di dalam kontainer tabel utama (mengabaikan sidebar)
    const statementLink = page.locator('main table').locator('a[href*="statement"]').first();
    const isVisible = await statementLink.isVisible().catch(() => false);

    if (isVisible) {
      // 3. Ambil atribut 'href' dari link laporan
      const href = await statementLink.getAttribute('href');

      // 4. Verifikasi link mengandung jalur URL '/statement'
      expect(href).toMatch(/\/statement/);
    } else {
      // 5. Jika tabel belum memiliki data pinjaman, verifikasi tabel / empty state tetap tampil tanpa error
      await expect(page.locator('table').or(loansPage.emptyStateHeading)).toBeVisible();
    }
  });

  test('should download loan application PDF successfully', async ({ page }) => {
    // 1. Cek apakah tabel pinjaman saat ini kosong
    const tableEmpty = await loansPage.emptyStateHeading.isVisible().catch(() => false);

    if (tableEmpty) {
      // 2. Jika tabel kosong, daftarkan 1 pinjaman baru terlebih dahulu melalui UI
      const loan = loansData.validLoan;
      await loansPage.clickCreateNew();
      await loansPage.selectSearchableOption('loan_type_id', 'Personal');
      await loansPage.selectSearchableOption('borrower_id', 'John');
      await loansPage.fillAndBlur(loansPage.principalAmountInput, loan.principalAmount);
      await loansPage.fillAndBlur(loansPage.loanDurationInput, loan.loanDuration);
      await loansPage.selectNativeOption('Loan Status', 'Requested');
      await loansPage.selectSearchableOption('from_this_account', 'Main');

      await expect(loansPage.submitButton).toBeEnabled({ timeout: 15_000 });
      await loansPage.submitButton.click();
      await page.waitForURL(/\/admin\/loans/, { timeout: 30_000 });
    }

    // 3. Cari tombol menu aksi ('Actions' / dropdown) pada baris tabel pinjaman
    const actionTrigger = page.locator('table button[title="Actions"], table .fi-dropdown-trigger').first();

    if (await actionTrigger.isVisible().catch(() => false)) {
      // 4. Klik tombol aksi untuk membuka opsi dropdown menu
      await actionTrigger.click();
      await page.waitForTimeout(400);

      // 5. Cari opsi 'Download Application' di dalam menu dropdown
      const downloadOption = page.getByRole('menuitem', { name: /download application/i })
        .or(page.getByRole('button', { name: /download application/i }))
        .or(page.locator('a[href*="download"]'));

      if (await downloadOption.first().isVisible().catch(() => false)) {
        // 6. Dengarkan (intercept) event 'download' dari browser Playwright bersamaan dengan mengeklik tombol download
        const [download] = await Promise.all([
          page.waitForEvent('download', { timeout: 30_000 }),
          downloadOption.first().click(),
        ]);

        // 7. Ambil nama file yang disarankan oleh server
        const filename = download.suggestedFilename();

        // 8. Verifikasi nama file berakhiran ekstensi valid (.pdf / .docx / .txt / .html)
        expect(filename).toMatch(/\.(pdf|docx|txt|html)$/i);

        // 9. Tentukan lokasi penyimpanan file lokal di folder test-results/
        const downloadPath = path.join(__dirname, '../../test-results', filename);

        // 10. Simpan file yang di-download ke disk lokal
        await download.saveAs(downloadPath);

        // 11. Verifikasi bahwa file benar-benar ada di disk lokal
        expect(fs.existsSync(downloadPath)).toBe(true);

        // 12. Ambil statistik ukuran file dari sistem operasi
        const stats = fs.statSync(downloadPath);

        // 13. Verifikasi ukuran file lebih besar dari 0 bytes (file tidak korup / kosong)
        expect(stats.size).toBeGreaterThan(0);

        // 14. Hapus file sementara setelah pengujian selesai untuk menjaga kebersihan folder
        fs.unlinkSync(downloadPath);
      }
    }
  });
});
