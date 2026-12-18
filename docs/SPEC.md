# Import Flow — Technical Specification (`SPEC.md`)

## 1. Overview & Problem Statement
**Import Flow** is a single-admin cross-border import ledger built for resellers who source products domestically (`BR`) and internationally (`JP`, `CN`), incur multi-currency batch costs (international shipping, import taxes, exporter commissions), sell single items or multi-product bundles, and split shared post-office courier trips across multiple sales.

The application replaces fragile spreadsheets with a clean web interface backed by Supabase Postgres, preserving historical cost snapshots (`exchange_rate_used` per batch and `unit_base_cost_brl` per sold item) so later settings or cost updates never corrupt past profit records.

---

## 2. Tech Stack & Infrastructure
- **Frontend:** React 19 + Vite + JavaScript (ES Modules), Tailwind CSS, `react-router-dom`, `lucide-react`, `xlsx` (SheetJS).
- **Backend / Database / Auth:** Supabase (Postgres 17 + Email/Password Auth)
  - Project name: `import-ledger`
  - Region: `sa-east-1` (São Paulo)
  - Project ref: `ecdsxucdnzhfaepkcqni`
  - Migration source of truth: `supabase/migrations/0001_initial_schema.sql`
- **Hosting / Deployment:** Single Vercel project (`import-flow`) linked to private GitHub repo `lucmachado47/import-flow`.
  - Production branch: `main` (never committed/pushed directly during sprint development).
  - Active development branch: `dev` (deploys as a Vercel Preview URL for visual QA).
  - Environment variables configured in Vercel (Preview & Production) and documented in `.env.example`:
    - `VITE_SUPABASE_URL`
    - `VITE_SUPABASE_ANON_KEY`
  - SPA routing: `vercel.json` rewrites all non-file routes to `/index.html`.
- **Language & Currency Conventions:**
  - All code and documentation in **English**; full bilingual UI internationalization (**English en** and **Brazilian Portuguese pt-BR**) via i18next + eact-i18next.
  - All monetary outputs and internal accounting in **BRL (`R$`)**, displaying original foreign currency (`JPY ¥`, `CNY ¥`, `USD $`) alongside BRL where batches were purchased abroad.

---

## 3. Authentication & Security Model
- **Single Admin Login Only:** Email + password sign-in via `supabase.auth.signInWithPassword({ email, password })`.
- **Strictly Excluded:** No public signup UI, no self-registration links, and no password recovery flow (the admin user is created manually in the Supabase dashboard with public signups disabled).
- **Session Handling:** Managed via `AuthContext` (`supabase.auth.getSession()` + `supabase.auth.onAuthStateChange`). Unauthenticated users are routed to `/login`; authenticated users see the App Shell with a Sign Out button.
- **Row Level Security (RLS):**
  - Enabled on all 5 tables (`settings`, `products`, `deliveries`, `sales`, `sale_items`).
  - Zero access for `anon`; strict `TO authenticated` owner isolation via `(select auth.uid()) = user_id` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE` (`WITH CHECK` included on `INSERT`/`UPDATE`).
  - Every table defaults `user_id` to `auth.uid()`, so frontend inserts do not need to pass `user_id` manually.
  - All database RPC functions use `SECURITY INVOKER` with `SET search_path = public`, ensuring RLS is enforced inside transactional RPC calls.

---

## 4. Database Schema (`public`)

### 4.1 `settings`
Stores the single admin's locked exchange rates and default operational fees (`unique (user_id)`).
| Column | Type | Constraints / Default |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL UNIQUE DEFAULT auth.uid()` FK → `auth.users(id)` |
| `jpy_to_brl` | `numeric(12,6)` | `NOT NULL DEFAULT 0.036000 CHECK (> 0)` |
| `cny_to_brl` | `numeric(12,6)` | `NOT NULL DEFAULT 0.780000 CHECK (> 0)` |
| `usd_to_brl` | `numeric(12,6)` | `NOT NULL DEFAULT 5.500000 CHECK (> 0)` |
| `default_commission_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 0.00 CHECK (>= 0)` |
| `default_delivery_fee_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 30.00 CHECK (>= 0)` |
| `created_at` / `updated_at` | `timestamptz` | Auto-managed |

> **First-Login Initialization:** When an authenticated user loads the app and has no row in `settings`, the frontend automatically upserts the default row (`jpy_to_brl: 0.036`, `cny_to_brl: 0.78`, `usd_to_brl: 5.50`, `default_commission_brl: 0`, `default_delivery_fee_brl: 30.00`).

### 4.2 `products` (Purchase Batches)
| Column | Type | Constraints / Default |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL DEFAULT auth.uid()` FK → `auth.users(id)` |
| `name` | `text` | `NOT NULL CHECK (trim(name) <> '')` |
| `category` | `text` | Nullable (category / variant) |
| `origin` | `text` | `NOT NULL CHECK (origin IN ('BR','JP','CN'))` |
| `quantity_purchased` | `integer` | `NOT NULL CHECK (> 0)` |
| `quantity_available` | `integer` | `NOT NULL CHECK (>= 0 AND <= quantity_purchased)` |
| `purchase_currency` | `text` | `NOT NULL CHECK (IN ('BRL','JPY','CNY','USD'))` |
| `total_product_value` | `numeric(14,2)` | `NOT NULL CHECK (>= 0)` (total batch cost in `purchase_currency`) |
| `exchange_rate_used` | `numeric(12,6)` | `NOT NULL DEFAULT 1.000000 CHECK (> 0)` |
| `intl_shipping_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 0.00 CHECK (>= 0)` |
| `import_tax_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 0.00 CHECK (>= 0)` |
| `commission_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 0.00 CHECK (>= 0)` |
| `unit_base_cost_brl` | `numeric(14,4)` | `GENERATED ALWAYS AS (((total_product_value * exchange_rate_used) + intl_shipping_brl + import_tax_brl + commission_brl) / quantity_purchased) STORED` |
| `suggested_price_brl` | `numeric(12,2)` | Nullable `CHECK (>= 0)` |
| `purchased_at` | `date` | `NOT NULL DEFAULT current_date` |
| `created_at` / `updated_at` | `timestamptz` | Auto-managed |

**Database Check Constraints:**
- Origin ↔ Currency: `BR → BRL`; `JP → JPY | BRL`; `CN → USD | CNY | BRL`.
- Domestic Extra Costs: If `origin = 'BR'`, then `intl_shipping_brl = 0 AND import_tax_brl = 0 AND commission_brl = 0`.
- BRL Exchange Rate: If `purchase_currency = 'BRL'`, then `exchange_rate_used = 1`.

### 4.3 `deliveries` (Courier Trips)
| Column | Type | Constraints / Default |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL DEFAULT auth.uid()` FK → `auth.users(id)` |
| `delivery_date` | `date` | `NOT NULL DEFAULT current_date` |
| `fee_brl` | `numeric(12,2)` | `NOT NULL DEFAULT 30.00 CHECK (>= 0)` |
| `notes` | `text` | Nullable |
| `created_at` / `updated_at` | `timestamptz` | Auto-managed |

### 4.4 `sales`
| Column | Type | Constraints / Default |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL DEFAULT auth.uid()` FK → `auth.users(id)` |
| `sale_date` | `date` | `NOT NULL DEFAULT current_date` |
| `customer_name` | `text` | Nullable |
| `total_received_brl` | `numeric(12,2)` | `NOT NULL CHECK (>= 0)` |
| `tracking_code` | `text` | Nullable |
| `delivery_id` | `uuid` | Nullable FK → `deliveries(id) ON DELETE SET NULL` |
| `created_at` / `updated_at` | `timestamptz` | Auto-managed |

### 4.5 `sale_items`
| Column | Type | Constraints / Default |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL DEFAULT auth.uid()` FK → `auth.users(id)` |
| `sale_id` | `uuid` | `NOT NULL` FK → `sales(id) ON DELETE CASCADE` |
| `product_id` | `uuid` | `NOT NULL` FK → `products(id) ON DELETE RESTRICT` |
| `quantity` | `integer` | `NOT NULL CHECK (> 0)` |
| `unit_base_cost_brl` | `numeric(14,4)` | `NOT NULL CHECK (>= 0)` (snapshot at sale time) |
| `created_at` | `timestamptz` | Auto-managed |
| Unique | | `(sale_id, product_id)` |

### 4.6 Atomic RPCs & Triggers
1. **`create_sale_with_items(p_sale_date, p_customer_name, p_total_received_brl, p_tracking_code, p_delivery_id, p_items)`**:
   - Atomically inserts `sales`, locks referenced `products` rows (`FOR UPDATE`), checks `quantity_available >= quantity`, inserts `sale_items` with a snapshot of `products.unit_base_cost_brl`, and decrements `products.quantity_available`.
   - `p_items` format: `[{ "product_id": "<uuid>", "quantity": 2 }, ...]`.
2. **`sale_items_restore_stock_after_delete` trigger**:
   - Deleting a row from `sales` cascades to `sale_items` and automatically restores `quantity_available = LEAST(quantity_purchased, quantity_available + OLD.quantity)` on each product in the same transaction.
3. **`save_delivery_with_sales(p_delivery_id, p_delivery_date, p_fee_brl, p_notes, p_sale_ids)`**:
   - Atomically creates or updates a courier delivery, clears `delivery_id` on previously linked sales that were deselected, and links all `p_sale_ids` to the delivery.

---

## 5. Exact Business Rules & Formulas

### 5.1 Unit Base Cost (Products / Purchase Batches)
```
batch_product_brl = total_product_value * exchange_rate_used
total_batch_cost_brl = batch_product_brl + intl_shipping_brl + import_tax_brl + commission_brl
unit_base_cost_brl = total_batch_cost_brl / quantity_purchased
```
- `exchange_rate_used` is snapshotted from `settings` at creation (`1.0` when `purchase_currency === 'BRL'`). Future updates to `settings` NEVER modify existing `products`.
- When `origin === 'BR'`, hide `intl_shipping_brl`, `import_tax_brl`, and `commission_brl` in the form and force all three to `0`.
- When `origin` is `'JP'` or `'CN'`, pre-fill `commission_brl` with `settings.default_commission_brl` (editable per batch).
- **Suggested Price Simulator:**
  - `estimated_profit_brl = suggested_price_brl - unit_base_cost_brl`
  - `estimated_profit_pct = unit_base_cost_brl > 0 ? (estimated_profit_brl / unit_base_cost_brl) * 100 : 0`

### 5.2 Sales & Tracking
- A sale can contain 1 product or a bundle of multiple distinct products.
- Recording a sale deducts stock; deleting a sale restores stock.
- `sale_items.unit_base_cost_brl` snapshots the product's `unit_base_cost_brl` at the time of sale.
- If `tracking_code` is non-empty, display:
  1. **Copy** button (copies code to clipboard with confirmation feedback).
  2. **Correios** button opening `https://rastreamento.correios.com.br/app/index.php` in a new tab (`target="_blank" rel="noopener noreferrer"`).

### 5.3 Courier Delivery Cost Split
For a courier delivery `D` with `fee_brl` and linked sales `S_1, ..., S_k`:
```
units_in_sale(S) = SUM(item.quantity for item in S.sale_items)
total_units_in_delivery(D) = SUM(units_in_sale(S) for S linked to D)
per_sale_courier_share(S) =
  if S.delivery_id is null or total_units_in_delivery(D) === 0: 0.00
  else: (D.fee_brl / total_units_in_delivery(D)) * units_in_sale(S)
```
- Sales with `delivery_id === null` have `0.00` BRL courier share and display a subtle `"No courier"` badge.

### 5.4 Per-Sale Profit & Dashboard KPIs
For each sale `S`:
```
items_cost_brl = SUM(item.quantity * item.unit_base_cost_brl)
total_cost_brl = items_cost_brl + per_sale_courier_share(S)
profit_brl = S.total_received_brl - total_cost_brl
profit_pct = total_cost_brl > 0 ? (profit_brl / total_cost_brl) * 100 : 0
```
**Dashboard Summary Cards:**
1. **Total Invested (BRL):** `SUM(product.quantity_purchased * product.unit_base_cost_brl)` across all purchase batches.
2. **Total Revenue (BRL):** `SUM(sale.total_received_brl)` across all sales.
3. **Net Profit (BRL):** `SUM(sale.profit_brl)` across all sales.
4. **Average Profit (%):** Mean of `sale.profit_pct` across all sales (`0` when no sales exist), with safe zero-division handling.
5. **Inventory Value (BRL):** `SUM(product.quantity_available * product.unit_base_cost_brl)` across all batches.
6. **Recent Sales:** Most recent sales (ordered by `sale_date DESC, created_at DESC`) with items summary, revenue, courier share / `"No courier"` badge, profit (BRL & %), and tracking buttons.

### 5.5 Excel (`.xlsx`) Import & Export
- **Export (`import-flow-export-YYYY-MM-DD.xlsx`):** 3 worksheets: `Products`, `Sales`, `Deliveries`.
- **Template (`import-flow-products-template.xlsx`):** 1 worksheet `Products` with clear headers and 1 sample row:
  - Headers: `name`, `category`, `origin`, `purchase_currency`, `quantity_purchased`, `quantity_available`, `total_product_value`, `exchange_rate_used`, `intl_shipping_brl`, `import_tax_brl`, `commission_brl`, `suggested_price_brl`, `purchased_at`.
- **Import Products (`.xlsx`):**
  - Parses uploaded workbook, validates each row against origin/currency/numeric/stock rules, fills `quantity_available = quantity_purchased` when blank, fills `exchange_rate_used` from Settings (`1` for `BRL`) when blank, enforces `0` extra costs for `BR` (warning if non-zero values were supplied), calculates preview `unit_base_cost_brl`, displays a preview & error summary table, and only inserts valid rows upon user confirmation.

---

## 6. Architecture & Folder Structure
```text
D:\Coding\import-flow\
├── docs/
│   ├── SPEC.md
│   └── TASKS.md
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── src/
│   ├── components/       # Layout, ProtectedRoute, modals, badges, reusable UI
│   ├── context/          # AuthContext, SettingsContext (or shared data hooks)
│   ├── lib/
│   │   ├── supabase.js       # Supabase client setup
│   │   ├── format.js         # BRL/FX/percent/date formatters
│   │   ├── calculations.js   # Pure business formulas (unit cost, courier split, profit, KPIs)
│   │   ├── calculations.test.js
│   │   ├── excel.js          # SheetJS export, template download, import parser/validator
│   │   └── excel.test.js
│   ├── pages/
│   │   ├── LoginPage.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── ProductsPage.jsx
│   │   ├── SalesPage.jsx
│   │   ├── DeliveriesPage.jsx
│   │   └── SettingsPage.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── vercel.json
└── README.md
```

---

## 7. Git & Quality Conventions
- **Branching:** All sprint commits happen on `dev`. Never commit or push to `main`.
- **Commit Messages:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`).
- **Design System:** Clean, modern fintech/ledger aesthetic (slate/neutral canvas, crisp white cards with subtle borders, emerald accents for profit, rose for loss, amber/indigo origin badges, tabular numerals `tabular-nums` for currency & percentages, responsive desktop sidebar + mobile navigation).
- **Verification Gate:** Every milestone must pass `npm run build`, automated tests (from M2 onward / pure math checks), and `@QA-Reviewer` code + logic review before advancing.
---

## 8. Internationalization (i18n — English & Brazilian Portuguese)
- **Libraries & Structure:**
  - `i18next` and `react-i18next` configured in `src/i18n/index.js` (initialized before rendering in `src/main.jsx`).
  - Structured JSON locale dictionaries:
    - `src/locales/en.json`
    - `src/locales/pt-BR.json`
- **Language Detection & Persistence:**
  - Storage key in `localStorage`: `import-flow:lang`.
  - Resolution order:
    1. Saved valid preference in `localStorage` (`en` or `pt-BR`).
    2. Browser `navigator.language` (use `pt-BR` if it starts with `pt`, case-insensitive; otherwise fallback to `en`).
  - Any manual toggle updates `i18next`, persists to `localStorage`, and syncs `document.documentElement.lang`.
- **Language Switcher UI:**
  - Compact, accessible `PT | EN` segmented toggle placed in:
    1. Main authenticated navigation (desktop sidebar + mobile header/drawer in `Layout.jsx`).
    2. `LoginPage.jsx` header/corner.
- **Full UI Coverage:**
  - Every user-facing string across navigation, Login, Dashboard KPIs & Recent Sales, Products & Batch modal, Sales & Bundle/Edit modals, Deliveries & Trip modal, Settings, Import Products modal, Confirm modal, Tracking actions, badges (e.g., `"No courier"` -> `"Sem motoboy"`), placeholders, empty states, validation messages, errors, and status banners/toasts.
  - Natural Brazilian Portuguese terminology for `pt-BR` (e.g., `"Motoboy"`, `"Custo Unitário Base"`, `"Lucro Líquido"`, `"Código de Rastreio"`, `"Sem motoboy"`).
- **Excel (`.xlsx`) Bilingual Compatibility:**
  - `normalizeHeaderKey` in `src/lib/excel.js` strips Unicode diacritics (`NFD`) and maps both English and Portuguese column headers (e.g., `Nome`, `Categoria`, `Origem`, `Moeda de Compra`, `Quantidade Comprada`, `Quantidade Disponível`, `Valor Total dos Produtos`, `Taxa de Câmbio`, `Frete Internacional (BRL)`, `Imposto de Importação (BRL)`, `Comissão (BRL)`, `Preço Sugerido (BRL)`, `Data da Compra`, plus common short aliases) cleanly to canonical DB fields so spreadsheet imports work identically regardless of active UI language.
  - Existing canonical/English headers and all 40 existing unit tests remain 100% compatible.
