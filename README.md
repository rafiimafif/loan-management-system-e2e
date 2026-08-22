# 🧪 QA Playwright Test Automation Suite

> End-to-End (E2E) Test Automation Framework using **Playwright**, **TypeScript**, and **Page Object Model (POM)** pattern targeting the **Laravel 10 + Filament 3 Loan Management System**.

---

## 📐 Project Structure

```mermaid
graph TD
    subgraph RepoApp["📦 App Repository (loan-management-system)"]
        A[Laravel 10 Backend & Frontend]
        B[Database Migrations & Models]
        C[Docker Server Infrastructure]
    end

    subgraph TargetEnv["🌐 Target Running Application"]
        D["http://localhost:8000 (or Staging / Prod Server)"]
    end

    subgraph RepoQA["🧪 Test Automation Repository (qa-playwright)"]
        E[Playwright Test Runner]
        F[Page Object Models - POM]
        G[Test Specs & Test Data]
    end

    RepoApp -->|"Deploys / Runs On"| TargetEnv
    RepoQA -->|"Executes E2E Tests via Browser & HTTP"| TargetEnv
```

```text
┌─────────────────────────────────────────────────────────┐
│   App Repository (loan-management-system)               │
│   • Laravel Backend, Filament UI & Database Migrations   │
└────────────────────────────┬────────────────────────────┘
                             │ Deploys / Runs On
                             ▼
┌─────────────────────────────────────────────────────────┐
│   Target Running Application Server                     │
│   • http://localhost:8000 (or Staging / Production)     │
└────────────────────────────▲────────────────────────────┘
                             │
                             │ Executes E2E Tests via Browser & HTTP
┌────────────────────────────┴────────────────────────────┐
│   QA Automation Repository (qa-playwright)              │
│   • Playwright Specs, Page Object Models & Config       │
└─────────────────────────────────────────────────────────┘
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js**: v18+ installed
- **Target App**: Docker container `loan-app` running on `http://localhost:8000`

### Installation
```bash
npm install
npx playwright install chromium
```

---

## 🚀 Running Tests

### Run All Tests (Full Suite)
```bash
npx playwright test --reporter=list
```

### Run Specific Test Suite
```bash
# Authentication tests
npx playwright test tests/auth/login.spec.ts --reporter=list

# Borrower CRUD tests
npx playwright test tests/borrowers/borrower-crud.spec.ts --reporter=list

# Loan Origination tests
npx playwright test tests/loans/loan-crud.spec.ts --reporter=list

# PDF Document Download tests
npx playwright test tests/loans/loan-documents.spec.ts --reporter=list
```

### Run Tests in Headed Mode (Browser UI Visible)
```bash
npx playwright test --headed
```

### Interactive UI Mode (Debugger)
```bash
npx playwright test --ui
```

---

## 📊 Viewing Test Reports & Traces

### Open HTML Test Report
```bash
npx playwright show-report
```

### Inspect Failed Test Trace
```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```

---

## 🎓 Key Framework Features

1. **Global Session Reuse (`auth.setup.ts`)**  
   Authenticates once during setup and saves `storageState` to `playwright/.auth/user.json`, eliminating 90% of login overhead.

2. **Page Object Model (POM)**  
   Encapsulates UI locators and actions into TypeScript classes (`LoginPage`, `BorrowersPage`, `LoansPage`).

3. **Filament / Livewire Handling**  
   - Handled DatePicker `readonly` inputs via Alpine.js `$wire.set()`.
   - Handled reactive Livewire `->live(onBlur: true)` inputs using `.fill()` + `.blur()`.
   - Handled Choices.js searchable dropdown selects.
   - Handled `wire:loading` disabled submit buttons using `toBeEnabled()`.

4. **PDF File Download Interception**  
   Intercepts browser downloads with `page.waitForEvent('download')`, validates suggested filename (`.pdf`), and verifies non-zero file size using `fs.statSync()`.

---

## 📖 Complete Tutorial (Bahasa Indonesia)

For a detailed step-by-step master guide written in Indonesian explaining how this project was built from scratch, refer to:
👉 [**`PLAYWRIGHT_GUIDE_ID.md`**](./PLAYWRIGHT_GUIDE_ID.md)
