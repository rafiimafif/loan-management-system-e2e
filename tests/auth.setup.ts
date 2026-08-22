import { test as setup, expect } from '@playwright/test';
import { STORAGE_STATE } from '../playwright.config';
import users from '../test-data/users.json';

/**
 * 🔑 SETUP AUTENTIKASI GLOBAL (SESSION REUSE)
 *
 * File ini berjalan PERTAMA KALI sebelum seluruh pengujian lain dieksekusi.
 * Tujuannya: Melakukan login 1 kali saja dan menyimpan cookie/session ke file JSON.
 */
setup('authenticate as admin', async ({ page }) => {
  // 1. Ambil kredensial admin dari file test-data/users.json
  const { email, password } = users.testCredentials.admin;

  // 2. Navigasi browser ke halaman login admin (/admin/login)
  await page.goto('/admin/login');

  // 3. Cari field input 'Email address' dan isi dengan email admin
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);

  // 4. Cari field input 'Password' dan isi dengan kata sandi admin
  await page.getByRole('textbox', { name: 'Password' }).fill(password);

  // 5. Klik tombol 'Sign in' untuk mengirimkan form login
  await page.getByRole('button', { name: 'Sign in' }).click();

  // 6. Tunggu URL browser berpindah ke area admin (/admin)
  await page.waitForURL(/\/admin/);

  // 7. Verifikasi bahwa URL browser saat ini BUKAN lagi halaman login
  await expect(page).not.toHaveURL(/\/admin\/login/);

  // 8. Simpan status session login (cookie & localStorage) ke file playwright/.auth/user.json
  await page.context().storageState({ path: STORAGE_STATE });
});
