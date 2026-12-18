# Import Flow — Sprint Milestone Plan (`TASKS.md`)

**Branch:** `dev` (all commits via Conventional Commits; never push to `main`)  
**Supabase Project:** `import-ledger` (`sa-east-1`, schema & RLS applied)  
**Vercel Project:** `import-flow` (linked to `lucmachado47/import-flow`, env vars configured)

---

## Milestone 1: Project Setup, Auth & App Shell
- [x] **1.1** Scaffold React + Vite + JavaScript + Tailwind CSS project with `react-router-dom`, `@supabase/supabase-js`, `lucide-react`, `xlsx`, and `vitest` (devDependency for unit testing formulas/Excel validation).
- [x] **1.2** Add `vercel.json` for SPA routing and verify `.env.example` & `.gitignore` (ensure `.env.local` is never committed).
- [x] **1.3** Implement `src/lib/supabase.js`, `src/lib/format.js`, and `src/lib/calculations.js` (core pure math utilities).
- [x] **1.4** Implement `AuthContext`, `ProtectedRoute`, and single-admin `LoginPage.jsx` (email + password only; strictly no signup or password recovery UI).
- [x] **1.5** Build responsive authenticated App Shell (`Layout.jsx` with navigation for Dashboard, Products, Sales, Deliveries, Settings, and Sign Out) with clean placeholder views for upcoming milestones.
- [x] **1.6** Verify `npm run build` succeeds cleanly, commit on `dev`, and pass `@QA-Reviewer` review.

---

## Milestone 2: Settings & Products / Purchase Batches
- [x] **2.1** Build `SettingsPage.jsx` to read/auto-initialize/update locked exchange rates (`JPY -> BRL`, `CNY -> BRL`, `USD -> BRL`), default exporter commission (BRL), and default courier delivery fee (BRL, starting at `30.00`).
- [x] **2.2** Build `ProductsPage.jsx` with batch listing table, search, origin filter (`BR`/`JP`/`CN`), stock badges, and CRUD modal/drawer.
- [x] **2.3** Enforce origin-dependent currency rules (`BR`: `BRL` only; `JP`: `JPY`/`BRL`; `CN`: `USD`/`CNY`/`BRL`), hide and zero extra costs (`intl_shipping_brl`, `import_tax_brl`, `commission_brl`) for `BR`, pre-fill `commission_brl` from Settings for `JP`/`CN`, and snapshot `exchange_rate_used` at creation time.
- [x] **2.4** Implement live Unit Base Cost (BRL) preview and optional Suggested Selling Price simulator (estimated profit BRL & % over base cost, zero-safe).
- [x] **2.5** Handle safe deletion (friendly message if linked to `sale_items`) and add unit tests for product cost & simulator formulas.
- [x] **2.6** Verify `npm test` and `npm run build` pass, commit on `dev`, and pass `@QA-Reviewer` review.

---

## Milestone 3: Sales, Bundles & Stock Management
- [x] **3.1** Build `SalesPage.jsx` with sales history table, search/filter, and New Sale modal supporting both single-product sales and multi-product bundles.
- [x] **3.2** Wire sale creation to atomic Supabase RPC `create_sale_with_items` (deducting stock and snapshotting `sale_items.unit_base_cost_brl`) with live cost/profit preview and stock availability validation.
- [x] **3.3** Support deleting sales (confirm modal; triggers atomic DB stock restoration) and editing sale metadata (date, customer, total received, tracking code).
- [x] **3.4** Implement tracking code actions: Copy button (with copied feedback) and Open Correios button (`https://rastreamento.correios.com.br/app/index.php` in a new tab).
- [x] **3.5** Display per-sale cost breakdown, courier share (with subtle `"No courier"` badge when unlinked), Profit (BRL), and Profit (%) with zero-division safety.
- [x] **3.6** Verify `npm test` and `npm run build` pass, commit on `dev`, and pass `@QA-Reviewer` review.

---

## Milestone 4: Courier Deliveries & Profit Dashboard
- [x] **4.1** Build `DeliveriesPage.jsx` with delivery trip listing, cost-per-unit metrics, linked sales breakdown, and Create/Edit Delivery modal.
- [x] **4.2** Pre-fill delivery fee from Settings (`default_delivery_fee_brl`, starting at `30.00` BRL, editable), allow linking 1+ sales across any customers, preview live unit-based cost split `(fee / total_units_in_delivery) * units_in_sale`, and save atomically via `save_delivery_with_sales`.
- [x] **4.3** Support deleting a courier delivery (confirm modal; unlinks sales back to `0.00` BRL / `"No courier"`).
- [x] **4.4** Build `DashboardPage.jsx` with the 5 KPI cards (Total Invested, Total Revenue, Net Profit BRL, Average Profit %, Inventory Value) and Recent Sales table with courier badges & tracking quick-actions.
- [x] **4.5** Add unit tests covering courier cost split across multi-customer/multi-unit sales, per-sale profit calculations (including zero-cost edge case), and dashboard KPI aggregations.
- [x] **4.6** Verify `npm test` and `npm run build` pass, commit on `dev`, and pass `@QA-Reviewer` review.

---

## Milestone 5: Excel (`.xlsx`) Import/Export, Portfolio README & Vercel Preview
- [x] **5.1** Implement `src/lib/excel.js` using SheetJS (`xlsx`):
  - Full workbook export (`Products`, `Sales`, `Deliveries` tabs)
  - Downloadable Products import template (clear headers + 1 sample row)
  - `.xlsx` parser & validator for Products/Batches with row-level error reporting and preview metrics
- [x] **5.2** Wire Excel UI actions (Export button accessible from Dashboard/header, plus Download Template & Import `.xlsx` modal with validation summary & confirmation step on Products page).
- [x] **5.3** Add unit tests for Excel import validation and export sheet builders.
- [x] **5.4** Write a polished, portfolio-ready English `README.md` (overview & problem solved, key features, business logic formulas, tech stack, database schema overview, local setup referencing `.env.example`, and screenshot placeholders).
- [x] **5.5** Verify `npm test` and `npm run build` pass, commit on `dev`, push `dev` to GitHub, verify Vercel Preview deployment is `READY` and visually accessible, and pass final `@QA-Reviewer` review.
---

## Milestone 6: Full Internationalization (i18n — EN & PT-BR)
- [x] **6.1** Install `i18next` and `react-i18next`, set up `src/i18n/index.js` with `localStorage` persistence + `navigator.language` detection (`pt*` -> `pt-BR`, fallback `en`), sync `document.documentElement.lang`, and author complete structured locale files `src/locales/en.json` and `src/locales/pt-BR.json`.
- [x] **6.2** Build a compact, accessible `PT | EN` language switcher component and mount it in both the main navigation (`Layout.jsx` desktop & mobile) and `LoginPage.jsx`.
- [x] **6.3** Translate 100% of user-facing strings across all pages, modals, badges (`"No courier"` -> `"Sem motoboy"`), empty states, validation messages, errors, and feedback banners using natural Brazilian Portuguese for `pt-BR` (`"Motoboy"`, `"Custo Unitário Base"`, `"Lucro Líquido"`, `"Código de Rastreio"`).
- [x] **6.4** Extend `src/lib/excel.js` (`normalizeHeaderKey` with Unicode diacritic stripping + Portuguese header aliases) and localized import/export UI messaging so `.xlsx` imports work seamlessly with both English and Portuguese headers while keeping all existing canonical headers and 40 tests passing.
- [x] **6.5** Add unit tests covering language detection/fallback/persistence and localized Portuguese Excel header parsing, update `README.md` to document bilingual `EN` / `PT-BR` i18n support, verify `npm test` and `npm run build` pass, commit with Conventional Commits (`feat(i18n): ...`) on `dev`, pass `@QA-Reviewer` verification, push `dev`, and confirm updated Vercel Preview is `READY`.
