# 📚 Panduan Master QA Test Automation Playwright & TypeScript
> **Studi Kasus Real-World**: E2E Testing pada Sistem Manajemen Pinjaman (Laravel 10 + Filament 3 + Livewire)

---

## 📋 Daftar Isi
1. [Pengenalan & Arsitektur Project](#1-pengenalan--arsitektur-project)
2. [Persiapan & Setup Project Dari Nol](#2-persiapan--setup-project-dari-nol)
3. [Pengelolaan Autentikasi & Session Reuse](#3-pengelolaan-autentikasi--session-reuse)
4. [Arsitektur Page Object Model (POM)](#4-arsitektur-page-object-model-pom)
5. [Trik Menangani Komponen UI Kompleks (Filament / Livewire)](#5-trik-menangani-komponen-ui-kompleks-filament--livewire)
6. [Pengujian Download Dokumen & File PDF](#6-pengujian-download-dokumen--file-pdf)
7. [Manajemen Data Uji (Data-Driven Testing)](#7-manajemen-data-uji-data-driven-testing)
8. [Panduan Eksekusi Test & Debugging](#8-panduan-eksekusi-test--debugging)

---

## 1. Pengenalan & Arsitektur Project

### Apa itu End-to-End (E2E) Testing?
**End-to-End (E2E) Testing** adalah metode pengujian perangkat lunak yang menguji seluruh alur aplikasi dari awal hingga akhir, mensimulasikan perilaku pengguna asli di browser.

### Mengapa Playwright + TypeScript?
- **Kecepatan & Keandalan**: Menggunakan skrip berbasis event yang secara otomatis menunggu elemen siap (*auto-waiting*).
- **Multi-Browser**: Mendukung Chromium, Firefox, dan WebKit (Safari).
- **Type Safety**: TypeScript memberikan autocomplete, deteksi error saat penulisan kode (*compile-time*), dan struktur kode yang rapi.
- **Trace Viewer & Native Reports**: Memiliki alat debugging visual bawaan yang sangat powerful.

### Arsitektur Terpisah (Decoupled Testing)
Di dunia kerja profesional (enterprise/SaaS/bank), kode otomatisasi QA **tidak pernah digabung ke dalam repository aplikasi utama**.

```mermaid
graph TD
    subgraph RepoApp["📦 Repository Aplikasi Utama (loan-management-system)"]
        A[Kode Backend & Frontend Laravel 10]
        B[Database Migrations & Models]
        C[Infrastruktur Server Docker]
    end

    subgraph TargetEnv["🌐 Target Server Aplikasi Berjalan"]
        D["http://localhost:8000 (atau Server Staging / Production)"]
    end

    subgraph RepoQA["🧪 Repository QA Automation (qa-playwright)"]
        E[Playwright Test Runner]
        F[Page Object Models - POM]
        G[Test Specs & Data Uji JSON]
    end

    RepoApp -->|"Deploy / Dijalankan Pada"| TargetEnv
    RepoQA -->|"Menjalankan E2E Testing via Browser & HTTP"| TargetEnv
```

```text
┌─────────────────────────────────────────────────────────┐
│   Repository Aplikasi Utama (loan-management-system)    │
│   • Backend Laravel 10, UI Filament & Migrasi Database  │
└────────────────────────────┬────────────────────────────┘
                             │ Deploy / Dijalankan Pada
                             ▼
┌─────────────────────────────────────────────────────────┐
│   Target Server Aplikasi Berjalan                       │
│   • http://localhost:8000 (atau Staging / Production)   │
└────────────────────────────▲────────────────────────────┘
                             │
                             │ Menjalankan E2E Testing via Browser & HTTP
┌────────────────────────────┴────────────────────────────┐
│   Repository QA Automation (qa-playwright)              │
│   • Playwright Specs, Page Object Models & Config       │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Persiapan & Setup Project Dari Nol

### Langkah 1: Inisialisasi Project Node.js & Playwright
Buka terminal di folder terpisah (`qa-playwright`):

```bash
mkdir qa-playwright
cd qa-playwright
npm init playwright@latest
```

Pilih opsi berikut saat prompt muncul:
- Bahasa: **TypeScript**
- Folder test: **tests**
- Tambahkan GitHub Actions workflow: **No**
- Install Playwright browsers: **Yes**

### Langkah 2: Konfigurasi `playwright.config.ts`
File `playwright.config.ts` adalah pusat kontrol konfigurasi Playwright. Berikut konfigurasi yang dioptimalkan untuk aplikasi berarsitektur single-threaded (seperti PHP `artisan serve`):

```typescript
import { defineConfig, devices } from '@playwright/test';
import path from 'path';

// Lokasi penyimpanan session login otomatis
export const STORAGE_STATE = path.join(__dirname, 'playwright/.auth/user.json');

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1, // Retries jika terjadi kendala jaringan

  // Dijalankan dengan 1 worker untuk mencegah server PHP sibuk/timeout
  workers: 1,

  reporter: 'html',

  use: {
    baseURL: 'http://localhost:8000',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
  },

  timeout: 90_000,

  expect: {
    timeout: 10_000,
  },

  projects: [
    // Project Setup: Berjalan pertama kali untuk login dan simpan session
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    // Project Browser: Menggunakan session yang sudah disimpan
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: STORAGE_STATE,
      },
      dependencies: ['setup'],
    },
  ],
});
```

---

## 3. Pengelolaan Autentikasi & Session Reuse

### Mengapa Session Reuse Penting?
Jika setiap skrip pengujian harus melakukan form login dari awal, waktu eksekusi pengujian akan sangat lambat (misal: 100 test x 5 detik = 500 detik hanya untuk login).

Dengan **Global Session Reuse**, kita melakukan autentikasi **1 kali saja**, lalu menyimpan cookie dan storage browser ke file JSON (`playwright/.auth/user.json`). Seluruh test berikutnya langsung menggunakan status login tersebut!

### Membuat `tests/auth.setup.ts`

```typescript
import { test as setup, expect } from '@playwright/test';
import { STORAGE_STATE } from '../playwright.config';
import users from '../test-data/users.json';

setup('authenticate as admin', async ({ page }) => {
  const { email, password } = users.testCredentials.admin;

  // 1. Buka halaman login
  await page.goto('/admin/login');
  
  // 2. Isi kredensial
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  
  // 3. Klik Sign In
  await page.getByRole('button', { name: 'Sign in' }).click();

  // 4. Pastikan berhasil masuk ke dashboard admin
  await page.waitForURL(/\/admin/);
  await expect(page).not.toHaveURL(/\/admin\/login/);

  // 5. Simpan status session login ke file JSON
  await page.context().storageState({ path: STORAGE_STATE });
});
```

---

## 4. Arsitektur Page Object Model (POM)

**Page Object Model (POM)** adalah pola desain di mana setiap halaman UI diwakili oleh sebuah Class TypeScript. Ini memisahkan **lokator & aksi UI** dari **logika pengujian (assertions)**.

### Struktur Folder Project
```text
qa-playwright/
├── pages/
│   ├── BasePage.ts           # Class induk: Navigasi umum, logout, notifikasi
│   ├── LoginPage.ts          # Encapsulation halaman login
│   ├── BorrowersPage.ts      # Encapsulation halaman Borrower
│   └── LoansPage.ts          # Encapsulation halaman Loan
├── tests/
│   ├── auth.setup.ts         # Global Auth Setup
│   ├── auth/
│   │   └── login.spec.ts     # Pengujian Autentikasi & Logout
│   ├── borrowers/
│   │   └── borrower-crud.spec.ts
│   └── loans/
│       ├── loan-crud.spec.ts
│       └── loan-documents.spec.ts
└── test-data/
    ├── users.json
    ├── borrowers.json
    └── loans.json
```

### 1. `pages/BasePage.ts` (Class Induk)
```typescript
import { Page, Locator, expect } from '@playwright/test';

export class BasePage {
  readonly page: Page;
  readonly userMenuButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.userMenuButton = page.locator('.fi-user-menu button').first();
  }

  async gotoPath(path: string) {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  async logout() {
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.userMenuButton).toBeVisible({ timeout: 15_000 });
    await this.userMenuButton.click();

    const signOutItem = this.page.getByRole('menuitem', { name: /sign out/i })
      .or(this.page.getByRole('button', { name: /sign out/i }));

    // Gunakan Promise.all untuk menangani redirect form POST
    await Promise.all([
      this.page.waitForURL(/\/admin\/login|:\d+\/?$/, { timeout: 30_000 }),
      signOutItem.first().click({ noWaitAfter: true }),
    ]);
  }
}
```

### 2. `pages/BorrowersPage.ts` (Class Borrower)
```typescript
import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class BorrowersPage extends BasePage {
  readonly heading: Locator;
  readonly newBorrowerLink: Locator;
  readonly searchInput: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly nationalIdInput: Locator;
  readonly phoneInput: Locator;
  readonly addressInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Borrowers', exact: true });
    this.newBorrowerLink = page.getByRole('link', { name: 'New borrower' }).first();
    this.searchInput = page.getByRole('searchbox', { name: 'Search', exact: true });

    this.firstNameInput = page.getByRole('textbox', { name: 'First Name*' });
    this.lastNameInput = page.getByRole('textbox', { name: 'Last Name*' });
    this.nationalIdInput = page.getByRole('textbox', { name: 'National ID*' });
    this.phoneInput = page.getByRole('textbox', { name: 'Phone number*' });
    this.addressInput = page.getByRole('textbox', { name: 'Address*' });

    this.submitButton = page.getByRole('button', { name: 'Create', exact: true });
  }

  async goto() {
    await this.page.goto('/admin/borrowers', { waitUntil: 'domcontentloaded' });

    // Handle middleware redirect jika profile belum 100%
    if (this.page.url().includes('profile-completion')) {
      await this.page.getByRole('button', { name: 'Complete Later' }).click().catch(() => {});
      await this.page.goto('/admin/borrowers', { waitUntil: 'domcontentloaded' });
    }

    await expect(this.heading).toBeVisible({ timeout: 30_000 });
  }

  async clickCreateNew() {
    await this.newBorrowerLink.click();
  }

  async expectTableVisible() {
    await expect(this.heading).toBeVisible();
    await expect(this.page.locator('table').or(this.page.getByRole('heading', { name: 'No borrowers' }))).toBeVisible();
  }
}
```

---

## 5. Trik Menangani Komponen UI Kompleks (Filament / Livewire)

Pengujian kerangka kerja modern seperti Filament 3 / Livewire / Alpine.js membutuhkan trik khusus:

### Trik 1: Input Readonly / DatePicker
Elemen DatePicker pada Filament memiliki atribut `readonly` pada tag HTML `<input>`. Jika dipanggil `.fill()`, Playwright akan memunculkan error *"Element is not editable"*.

**Solusi**: Gunakan Alpine.js `$wire.set()` via `page.evaluate()`:
```typescript
await page.evaluate(() => {
  const el = document.querySelector('input[id*="dob"]');
  if (el) {
    const alpineEl = el.closest('[x-data]');
    if (alpineEl && (window as any).Alpine) {
      (window as any).Alpine.$data(alpineEl).$wire.set('data.dob', '1990-05-15');
    }
  }
});
```

### Trik 2: Reaktivitas Livewire (`onBlur: true`)
Bidang yang mengkalkulasi angka secara otomatis (misal: bunga & total pembayaran pinjaman) membutuhkan event `blur` untuk memicu roundtrip ke server Livewire:
```typescript
async fillAndBlur(locator: Locator, value: string) {
  await locator.fill(value);
  await locator.blur(); // Memicu event Livewire live
  await this.page.waitForTimeout(500); // Beri waktu server memproses
}
```

### Trik 3: Tombol Disabled `wire:loading`
Saat Livewire sedang memproses data di background, tombol submit akan mendapat atribut `disabled`. Selalu gunakan `toBeEnabled()` sebelum mengklik:
```typescript
await expect(borrowersPage.submitButton).toBeEnabled({ timeout: 15_000 });
await borrowersPage.submitButton.click();
```

---

## 6. Pengujian Download Dokumen & File PDF

Playwright dapat menangkap event download browser secara otomatis tanpa membuka dialog OS:

### Contoh Kode: `tests/loans/loan-documents.spec.ts`

```typescript
import { test, expect } from '@playwright/test';
import { LoansPage } from '../../pages/LoansPage';
import fs from 'fs';
import path from 'path';

test.describe('Loan Document & PDF Downloads', () => {
  let loansPage: LoansPage;

  test.beforeEach(async ({ page }) => {
    loansPage = new LoansPage(page);
    await loansPage.goto();
  });

  test('should download loan application PDF successfully', async ({ page }) => {
    // 1. Buka menu aksi pada baris tabel
    const actionTrigger = page.locator('table button[title="Actions"]').first();
    if (await actionTrigger.isVisible()) {
      await actionTrigger.click();

      const downloadOption = page.getByRole('menuitem', { name: /download application/i });

      // 2. Intercept event download dari browser
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30_000 }),
        downloadOption.first().click(),
      ]);

      // 3. Verifikasi nama file berakhiran .pdf
      const filename = download.suggestedFilename();
      expect(filename).toMatch(/\.(pdf|docx)$/i);

      // 4. Simpan file ke folder lokal sementara
      const downloadPath = path.join(__dirname, '../../test-results', filename);
      await download.saveAs(downloadPath);

      // 5. Verifikasi file ada di disk dan ukuran file > 0 bytes
      expect(fs.existsSync(downloadPath)).toBe(true);
      const stats = fs.statSync(downloadPath);
      expect(stats.size).toBeGreaterThan(0);

      // 6. Bersihkan file setelah pengujian
      fs.unlinkSync(downloadPath);
    }
  });
});
```

---

## 7. Manajemen Data Uji (Data-Driven Testing)

Simpan seluruh data kredensial dan form ke dalam file JSON di folder `test-data/` agar skrip pengujian tetap bersih.

### `test-data/users.json`
```json
{
  "testCredentials": {
    "admin": {
      "email": "admin@test.com",
      "password": "password123"
    }
  },
  "invalidCredentials": {
    "wrongPassword": {
      "email": "admin@test.com",
      "password": "wrongpassword123"
    }
  }
}
```

### `test-data/borrowers.json`
```json
{
  "validBorrower": {
    "firstName": "John",
    "lastName": "Mwale",
    "gender": "Male",
    "dob": "1990-05-15",
    "occupation": "Employed",
    "nationalId": "123456/78/9",
    "phone": "+260971234567",
    "address": "123 Cairo Road, Lusaka"
  }
}
```

---

## 8. Panduan Eksekusi Test & Debugging

### Perintah Utama Eksekusi Test

| Tujuan Eksekusi | Perintah CLI |
|:---|:---|
| Menjalankan **Seluruh Test** | `npx playwright test --reporter=list` |
| Menjalankan Test secara **Headed (Browser Terlihat)** | `npx playwright test --headed` |
| Menjalankan **Spesifik File Test** | `npx playwright test tests/borrowers/borrower-crud.spec.ts --reporter=list` |
| Buka **Laporan HTML Interactive** | `npx playwright show-report` |
| Menjalankan **UI Mode (Interactive Debugger)** | `npx playwright test --ui` |

### Cara Menggunakan Trace Viewer untuk Debugging Failures
Jika ada test yang gagal, Playwright menyimpan file trace zip. Buka file trace tersebut dengan perintah:

```bash
npx playwright show-trace test-results/path-to-failed-test/trace.zip
```

Anda dapat melihat snapshot DOM millisecond demi millisecond, status jaringan, log konsol, dan rekaman video tepat pada titik waktu kegagalan! 🚀
