import { defineConfig, devices } from '@playwright/test';
import path from 'path';

export const STORAGE_STATE = path.join(__dirname, 'playwright/.auth/user.json');

/**
 * Playwright Configuration — Loan Management System
 * Target: http://localhost:8000/admin (Laravel Filament Panel)
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,

  // Run sequentially with 1 worker because PHP artisan serve is single-threaded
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
    // Setup project runs before all authenticated tests
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Re-use saved authentication state!
        storageState: STORAGE_STATE,
      },
      dependencies: ['setup'],
    },
  ],
});
