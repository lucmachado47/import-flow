# Import Flow

A single-admin web ledger for cross-border product resellers to track multi-currency purchase batches, landed unit costs, single and bundled sales, shared courier delivery trips, and real-time profit margins in **BRL (`R$`)**.

> **End-User Guide (Português - Brasil):** For a practical, non-technical store-owner walkthrough in Brazilian Portuguese, read the [Guia do Usuário](docs/GUIA_DO_USUARIO.md).

---

## Problem Solved

Small-scale importers sourcing inventory across **Brazil (`BR`)**, **Japan (`JP`)**, and **China (`CN`)** typically manage costs in fragile spreadsheets where:

- Updating an exchange rate accidentally recalculates historical batch costs and past profits.
- International shipping, import taxes, and exporter commissions must be apportioned across purchase batches without polluting domestic (`BR`) orders.
- A single courier trip to the post office carries multiple orders for different customers, making fair per-order shipping cost allocation tedious.
- Bundled sales (multiple products sold together) require manual stock deduction and error-prone stock restoration when an order is canceled.

**Import Flow** replaces those spreadsheets with a clean React + Supabase Postgres application that snapshots historical FX rates and unit costs, enforces accounting constraints at the database level, and still supports one-click Excel (`.xlsx`) import/export whenever spreadsheet workflows are needed.

---

## Key Features

- **Single-Admin Authentication:** Clean email/password sign-in powered by Supabase Auth (`signInWithPassword`), with public self-registration and password recovery intentionally excluded.
- **Locked Exchange Rates & Operational Defaults:** Configure locked `JPY → BRL`, `CNY → BRL`, and `USD → BRL` rates, default exporter commission (`BRL`), and default courier delivery fee (`BRL`, starting at `R$ 30.00`). Settings changes apply only to future batches, never mutating historical snapshots.
- **Multi-Origin Purchase Batches (`BR`, `JP`, `CN`):**
  - Enforces origin-specific purchase currencies (`BR`: `BRL`; `JP`: `JPY`/`BRL`; `CN`: `USD`/`CNY`/`BRL`).
  - Automatically hides and zeroes international shipping, import tax, and exporter commission for domestic (`BR`) batches, while pre-filling commission from Settings for `JP`/`CN`.
  - Live **Unit Base Cost (BRL)** calculation and optional **Suggested Selling Price** margin simulator.
- **Sales, Multi-Product Bundles & Atomic Stock Sync:**
  - Record single-item sales or multi-product bundles in one atomic Postgres transaction (`create_sale_with_items`), deducting inventory and snapshotting each item's `unit_base_cost_brl`.
  - Deleting a sale cascades to `sale_items` and automatically restores sold quantities back to batch stock via a database trigger.
  - Built-in **Correios Tracking** quick actions (one-click Copy with feedback + direct link to [Correios Rastreamento](https://rastreamento.correios.com.br/app/index.php)).
- **Shared Courier Deliveries & Proportional Cost Splitting:**
  - Link one or more sales across any customers to a single courier trip (`save_delivery_with_sales`).
  - Splits the trip fee proportionally by total units shipped; unlinked sales clearly display `R$ 0,00` and a subtle `"No courier"` badge.
- **Live Profit Dashboard:**
  - Real-time KPI summary cards (**Total Invested**, **Total Revenue**, **Net Profit (BRL)**, **Average Profit (%)**, **Inventory Value**) plus a **Recent Sales** ledger.
- **Bilingual Internationalization (`EN` / `PT-BR`):**
  - Full interface localization powered by `i18next` and `react-i18next` with structured `en.json` and `pt-BR.json` dictionaries using natural Brazilian Portuguese ledger terminology (`Motoboy`, `Custo Unitário Base`, `Lucro Líquido`, `Código de Rastreio`, `Sem motoboy`).
  - Automatic language detection (`localStorage` preference → browser `navigator.language` starting with `pt` → `pt-BR`, otherwise `en`), synced with `document.documentElement.lang` and locale-aware date/number formatting.
  - Compact `PT | EN` segmented language switcher available in both the Login screen and the main navigation (desktop sidebar and mobile top bar/drawer).
- **Lazy-Loaded Bilingual Excel (`.xlsx`) Import & Export:**
  - Export the entire ledger into a 3-tab workbook (`Products`, `Sales`, `Deliveries`) with computed metrics.
  - Download a ready-to-use Products `.xlsx` template and import batches through a validation preview modal before committing valid rows to Postgres.
  - Accepts both English and Portuguese (including accented) column headers via Unicode diacritic normalization (`NFD`), so switching UI languages never breaks spreadsheet imports.

---

## Business Logic Formulas

All monetary accounting and KPI outputs are calculated in **BRL (`R$`)** with zero-division safeguards.

### 1. Unit Base Cost (Purchase Batches)
```text
batch_product_brl    = total_product_value * exchange_rate_used
total_batch_cost_brl = batch_product_brl + intl_shipping_brl + import_tax_brl + commission_brl
unit_base_cost_brl   = total_batch_cost_brl / quantity_purchased
```
- `exchange_rate_used` is `1.000000` whenever `purchase_currency = 'BRL'`.
- For domestic (`BR`) batches, `intl_shipping_brl = 0`, `import_tax_brl = 0`, and `commission_brl = 0`.
- **Suggested Selling Price Simulator:**
  ```text
  estimated_profit_brl = suggested_price_brl - unit_base_cost_brl
  estimated_profit_pct = unit_base_cost_brl > 0 ? (estimated_profit_brl / unit_base_cost_brl) * 100 : 0
  ```

### 2. Courier Delivery Cost Split
For a courier trip $D$ with fee `fee_brl` and linked sales $S_1, \dots, S_k$:
```text
units_in_sale(S)           = SUM(item.quantity for item in S.sale_items)
total_units_in_delivery(D) = SUM(units_in_sale(S) for S linked to D)

per_sale_courier_share(S)  =
  if S.delivery_id is null OR total_units_in_delivery(D) == 0:
    0.00
  else:
    (D.fee_brl / total_units_in_delivery(D)) * units_in_sale(S)
```

### 3. Per-Sale Profit & Dashboard KPIs
For each sale $S$:
```text
items_cost_brl = SUM(item.quantity * item.unit_base_cost_brl)
total_cost_brl = items_cost_brl + per_sale_courier_share(S)
profit_brl     = S.total_received_brl - total_cost_brl
profit_pct     = total_cost_brl > 0 ? (profit_brl / total_cost_brl) * 100 : 0
```

| Dashboard KPI | Formula |
|---|---|
| **Total Invested (BRL)** | `SUM(product.quantity_purchased * product.unit_base_cost_brl)` |
| **Total Revenue (BRL)** | `SUM(sale.total_received_brl)` |
| **Net Profit (BRL)** | `SUM(sale.profit_brl)` |
| **Average Profit (%)** | Mean of `sale.profit_pct` across all sales (`0` when no sales exist) |
| **Inventory Value (BRL)** | `SUM(product.quantity_available * product.unit_base_cost_brl)` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite, JavaScript (ES Modules), Tailwind CSS v4, React Router v7 |
| **Internationalization** | `i18next`, `react-i18next` (`en` & `pt-BR` with `localStorage` persistence & `navigator.language` fallback) |
| **Icons & Spreadsheets** | Lucide React, SheetJS (`xlsx`, dynamically code-split on demand) |
| **Backend & Database** | Supabase (PostgreSQL 17, Row Level Security, PL/pgSQL RPCs & Triggers, Email/Password Auth) |
| **Testing** | Vitest |
| **Deployment** | Vercel (with SPA rewrites in `vercel.json`) |

---

## Database Schema Overview

Defined in [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql):

| Table | Purpose | Key Constraints & Behavior |
|---|---|---|
| `public.settings` | Admin's locked FX rates & default fees | `UNIQUE (user_id)`, FX rates `> 0`, fees `>= 0`, `default_delivery_fee_brl = 30.00` |
| `public.products` | Domestic & international purchase batches | Stored generated column `unit_base_cost_brl`, origin/currency check constraints, `BR` extra-costs zero check, `BRL` FX unity check, `0 <= quantity_available <= quantity_purchased` |
| `public.deliveries` | Shared courier trips | `fee_brl >= 0` (default `30.00`), optional `notes` |
| `public.sales` | Customer orders (single or bundle) | `total_received_brl >= 0`, optional `tracking_code`, nullable `delivery_id` FK (`ON DELETE SET NULL`) |
| `public.sale_items` | Line items per sale | `UNIQUE (sale_id, product_id)`, `unit_base_cost_brl` snapshot at sale time, `ON DELETE CASCADE` from `sales`, `ON DELETE RESTRICT` on `products` |

### Database Security & Atomicity
- **Strict Row Level Security (RLS):** Enabled on all 5 tables with zero access for `anon` and owner-only isolation (`(select auth.uid()) = user_id`) for `authenticated`. Every table defaults `user_id` to `auth.uid()`.
- **Stored Generated Column:** `products.unit_base_cost_brl` is computed and persisted directly by PostgreSQL (`GENERATED ALWAYS AS (...) STORED`), keeping backend and UI cost accounting consistent.
- **Automatic Stock Restoration Trigger:** `sale_items_restore_stock_after_delete` (`AFTER DELETE ON public.sale_items`) restores `quantity_available = LEAST(quantity_purchased, quantity_available + OLD.quantity)` whenever a sale is deleted.
- **Atomic `SECURITY INVOKER` RPCs:**
  - `create_sale_with_items(...)`: Locks product rows (`FOR UPDATE`), verifies available stock, snapshots `unit_base_cost_brl` into `sale_items`, inserts `sales`, and deducts inventory in one transaction.
  - `save_delivery_with_sales(...)`: Creates or updates a courier trip, unlinks deselected sales, and links newly selected sales atomically.

---

## Local Setup

### 1. Clone & Install Dependencies
```bash
git clone <your-repo-url> import-flow
cd import-flow
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_your_publishable_key
```

> Never commit `.env.local` or service-role keys. Only the public Supabase URL and anon/publishable key are used by the frontend.

### 3. Apply Database Migration
Run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) in your Supabase project via the **SQL Editor** or Supabase CLI (`supabase db push`).

### 4. Provision the Single Admin User in Supabase
Because Import Flow intentionally omits public signup UI:
1. Open your Supabase Dashboard → **Authentication → Sign In / Providers** and **disable** public email signups (*Allow new users to sign up = OFF*).
2. Go to **Authentication → Users → Add User → Create New User** and create your admin email and password (mark email as confirmed).

### 5. Run Locally, Test & Build
```bash
# Start development server
npm run dev

# Run unit tests (formulas, product/sale/delivery helpers, Excel import/export)
npm test

# Create production bundle
npm run build
```

---

## Screenshots

### Dashboard & Profit KPIs
Real-time overview of total invested capital, revenue, net profit after courier allocation, average margin, active inventory value, and recent sales.

![Import Flow Dashboard showing real-time profit KPIs and recent sales](docs/screenshots/home.png)

### Products & Purchase Batches
Multi-origin (`BR`, `JP`, `CN`) batch ledger with locked FX snapshots, extra landed costs, live Unit Base Cost, stock status badges, and Excel (`.xlsx`) import/template tools.

![Products and Purchase Batches table with origin badges, Unit Base Cost, and stock status](docs/screenshots/products.png)

### Sales & Multi-Product Bundles
Single-item and bundled sales ledger with atomic stock deduction, per-sale courier cost share, net profit calculation, and one-click Correios tracking actions.

![Sales ledger displaying single and bundled orders, net profit, and Correios tracking](docs/screenshots/sales.png)

### Courier Deliveries & Proportional Cost Split
Shared courier trips linking one or more sales across customers, splitting the trip fee proportionally by total units shipped.

![Courier Deliveries view showing shared trips and proportional per-sale cost splitting](docs/screenshots/deliveries.png)

### Settings — Locked Exchange Rates & Operational Defaults
Locked `JPY`, `CNY`, and `USD` to `BRL` rates plus default exporter commission and courier delivery fee that apply strictly to future records without altering historical snapshots.

![Settings page with locked FX rates and default operational fees](docs/screenshots/settings.png)
