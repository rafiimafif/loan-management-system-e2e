import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import users from '../../test-data/users.json';

/**
 * 🔒 SUITE PENGUJIAN AUTENTIKASI & LOGOUT (POM Pattern)
 *
 * Menguji fungsionalitas form login admin, validasi input kosong/salah,
 * serta alur logout dari sistem.
 */

test.describe('Authentication (POM)', () => {
  // Gunakan konteks unauthenticated (tanpa cookie ter simpan) khusus untuk test login
  test.use({ storageState: { cookies: [], origins: [] } });

  let loginPage: LoginPage;

  // Dipanggil sebelum setiap skrip test berjalan (Setup Per Test)
  test.beforeEach(async ({ page }) => {
    // 1. Inisialisasi Page Object Model halaman login
    loginPage = new LoginPage(page);

    // 2. Buka halaman login di browser
    await loginPage.goto();
  });

  test('should display the login form', async () => {
    // 1. Verifikasi bahwa form login (input email, input password, tombol sign-in) terlihat di layar
    await loginPage.expectLoginFormVisible();
  });

  test('should login successfully with valid admin credentials', async ({ page }) => {
    // 1. Ambil kredensial admin yang valid dari file JSON
    const { email, password } = users.testCredentials.admin;

    // 2. Lakukan login dan tunggu redirect ke dashboard admin
    await loginPage.loginAndWaitForRedirect(email, password);

    // 3. Ambil URL browser saat ini
    const currentUrl = page.url();

    // 4. Verifikasi URL tidak lagi berada di halaman /admin/login
    expect(currentUrl).not.toContain('/admin/login');

    // 5. Verifikasi URL saat ini mengandung /admin (Dashboard)
    expect(currentUrl).toContain('/admin');
  });

  test('should show error with invalid password', async ({ page }) => {
    // 1. Ambil kredensial dengan password yang salah dari file JSON
    const { email, password } = users.invalidCredentials.wrongPassword;

    // 2. Kirimkan form login dengan password salah
    await loginPage.login(email, password);

    // 3. Tunggu hingga tombol Sign In kembali aktif (menandakan respons server selesai)
    await expect(loginPage.signInButton).toBeEnabled({ timeout: 20_000 });

    // 4. Verifikasi pengguna tetap berada di halaman login (/admin/login)
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('should show validation error for empty email', async ({ page }) => {
    // 1. Isi hanya password tanpa mengisi email
    await loginPage.passwordInput.fill('somepassword');

    // 2. Klik tombol Sign In
    await loginPage.signInButton.click();

    // 3. Verifikasi sistem menolak dan pengguna tetap berada di halaman login
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('should show validation error for empty password', async ({ page }) => {
    // 1. Isi hanya email tanpa mengisi password
    await loginPage.emailInput.fill('admin@test.com');

    // 2. Klik tombol Sign In
    await loginPage.signInButton.click();

    // 3. Verifikasi sistem menolak dan pengguna tetap berada di halaman login
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('should show validation error for empty form submission', async ({ page }) => {
    // 1. Langsung klik tombol Sign In tanpa mengisi email & password
    await loginPage.signInButton.click();

    // 2. Verifikasi sistem menolak dan pengguna tetap berada di halaman login
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});

test.describe('Logout (POM)', () => {
  // Gunakan konteks unauthenticated untuk test logout
  test.use({ storageState: { cookies: [], origins: [] } });

  test('should logout successfully', async ({ page }) => {
    // 1. Inisialisasi Page Object Model halaman login
    const loginPage = new LoginPage(page);
    const { email, password } = users.testCredentials.admin;

    // 2. Buka halaman login & lakukan login sebagai admin
    await loginPage.goto();
    await loginPage.loginAndWaitForRedirect(email, password);

    // 3. Panggil method logout pada POM (membuka menu pengguna & klik Sign Out)
    await loginPage.logout();

    // 4. Verifikasi pengguna berhasil keluar dan diarahkan kembali ke halaman login (/admin/login)
    await expect(page).toHaveURL(/\/admin\/login|:\d+\/?$/, { timeout: 30_000 });
  });
});
