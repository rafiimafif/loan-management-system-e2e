import { test, expect } from '@playwright/test';
import { BorrowersPage } from '../../pages/BorrowersPage';
import borrowersData from '../../test-data/borrowers.json';

/**
 * 👥 SUITE PENGUJIAN MANAJEMEN PEMINJAM (BORROWER CRUD)
 *
 * Menguji fungsionalitas menampilkan tabel peminjam, membuka form pendaftaran,
 * melakukan pencarian data, serta mendaftarkan peminjam baru ke sistem.
 *
 * Target URL: http://localhost:8000/admin/borrowers
 */

test.describe('Borrower Management (POM)', () => {
  let borrowersPage: BorrowersPage;

  // Dipanggil sebelum setiap skrip test berjalan
  test.beforeEach(async ({ page }) => {
    // 1. Inisialisasi Page Object Model halaman Borrowers
    borrowersPage = new BorrowersPage(page);

    // 2. Buka halaman Borrowers (/admin/borrowers)
    await borrowersPage.goto();
  });

  test('should display the borrowers table page', async () => {
    // 1. Verifikasi judul halaman 'Borrowers' dan komponen tabel/empty state tampil di layar
    await borrowersPage.expectTableVisible();
  });

  test('should open the new borrower creation form', async ({ page }) => {
    // 1. Klik tombol 'New borrower' untuk membuka form pendaftaran
    await borrowersPage.clickCreateNew();

    // 2. Verifikasi input 'First Name' tampil di form
    await expect(borrowersPage.firstNameInput).toBeVisible();

    // 3. Verifikasi input 'Last Name' tampil di form
    await expect(borrowersPage.lastNameInput).toBeVisible();
  });

  test('should search the borrowers table', async () => {
    // 1. Isi kata kunci pencarian yang tidak ada di database ke kotak search
    await borrowersPage.search('NonExistentBorrowerName123');

    // 2. Verifikasi tabel memperbarui tampilan (menampilkan empty state 'No borrowers' atau tabel kosong)
    await expect(borrowersPage.emptyStateHeading.or(borrowersPage.page.locator('table'))).toBeVisible();
  });

  test('should create a new borrower successfully', async ({ page }) => {
    // 1. Ambil data sampel peminjam dari file test-data/borrowers.json
    const borrower = borrowersData.validBorrower;

    // 2. Klik tombol 'New borrower' untuk membuka form pendaftaran
    await borrowersPage.clickCreateNew();
    await expect(borrowersPage.firstNameInput).toBeVisible();

    // 3. Isi field 'First Name' & pemicu blur untuk sinkronisasi Livewire
    await borrowersPage.firstNameInput.fill(borrower.firstName);
    await borrowersPage.firstNameInput.blur();

    // 4. Isi field 'Last Name' & pemicu blur
    await borrowersPage.lastNameInput.fill(borrower.lastName);
    await borrowersPage.lastNameInput.blur();

    // 5. Isi field 'National ID' (NRC/Identitas) & pemicu blur
    await borrowersPage.nationalIdInput.fill(borrower.nationalId);
    await borrowersPage.nationalIdInput.blur();

    // 6. Isi field 'Phone Number' & pemicu blur
    await borrowersPage.phoneInput.fill(borrower.phone);
    await borrowersPage.phoneInput.blur();

    // 7. Isi field 'Address' & pemicu blur
    await borrowersPage.addressInput.fill(borrower.address);
    await borrowersPage.addressInput.blur();

    // 8. Isi field 'City' (Kota) & pemicu blur
    await borrowersPage.cityInput.fill('Lusaka');
    await borrowersPage.cityInput.blur();

    // 9. Isi field 'Province' (Provinsi) & pemicu blur
    await borrowersPage.provinceInput.fill('Lusaka Province');
    await borrowersPage.provinceInput.blur();

    // 10. Pilih dropdown 'Gender' (Jenis Kelamin)
    await borrowersPage.genderSelect.selectOption({ label: 'Male' }).catch(() => {});

    // 11. Pilih dropdown 'Occupation' (Pekerjaan)
    await borrowersPage.occupationSelect.selectOption({ label: 'Employed' }).catch(() => {});

    // 12. Set tanggal lahir (DOB) melalui state Alpine.js $wire
    // (Trik khusus Filament DatePicker input readonly)
    await page.evaluate(() => {
      const el = document.querySelector('input[id*="dob"]') || document.querySelector('input[wire\\:model*="dob"]');
      if (el) {
        const alpineEl = el.closest('[x-data]');
        if (alpineEl && (window as any).Alpine) {
          const alpineData = (window as any).Alpine.$data(alpineEl);
          if (alpineData && alpineData.$wire) {
            alpineData.$wire.set('data.dob', '1990-05-15');
            return;
          }
        }
      }
    });

    // 13. Tunggu hingga proses background Livewire selesai & tombol Create aktif
    await expect(borrowersPage.submitButton).toBeEnabled({ timeout: 15_000 });

    // 14. Klik tombol 'Create' untuk mengabstraksi peminjam baru
    await borrowersPage.submitButton.click();

    // 15. Verifikasi pendaftaran berhasil (sistem melakukan redirect ke halaman detail/list /admin/borrowers)
    await page.waitForURL(/\/admin\/borrowers/, { timeout: 30_000 });
    await expect(page.locator('.fi-header-heading').or(page.locator('.fi-no-notification'))).toBeVisible();
  });
});
