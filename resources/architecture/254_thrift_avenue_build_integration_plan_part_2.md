# 254 Thrift Avenue – Build & Integration Plan (Part 2)

> This is **Part 2 of 2**. Part 1 is **"254 Thrift Avenue – System Architecture Blueprint"**, which defines the domain model, schema, user flows, and scanner design. This document focuses on platform setup, implementation order, auth integration, app structure, settings, and FX integration.

This document continues from **"254 Thrift Avenue – System Architecture Blueprint (Part 1)"** and focuses on:

- Cloud platform setup (Supabase + Vercel)
- Implementation order for CursorAI
- Supabase Auth integration
- Application components & modules
- Settings and configuration (system + user)
- ExchangeRate API integration plan

Refer to Part 1 for the core domain model, schema, roles, scanner design, and user flows.

---

## ⚠️ Implementation Status & Changes (Updated 2025-01-XX)

**Status:** ✅ **Core features completed** - All major features from the original plan have been implemented.

### Key Changes from Original Plan:

1. **Customers Consolidation:** 
   - The `customers` table was consolidated into the `companies` table.
   - Individual customers are now companies with `company_type = 'buyer'` and a contact record.
   - The `/api/customers` route still exists for backward compatibility but should use `/api/companies` instead.

2. **Profiles Name Structure:**
   - Migrated from `full_name` to `first_name`, `middle_initial`, `last_name`.
   - The `full_name` column still exists for backward compatibility but is deprecated.

3. **API Route Names:**
   - FX Rates: `/api/fx-rates` (not `/api/fx`)
   - App Settings: `/api/app-settings` (not `/api/settings`)

4. **Frontend Page Names:**
   - FX Rates: `FXRatesPage.tsx` at route `/settings/fx-rates` (not `FxSettingsPage.tsx` at `/settings/system/fx`)

5. **Additional Features Implemented:**
   - Companies Management (with contacts)
   - Deals Management (with deal lines)
   - Shipments Management (with shipment lines)
   - Bills Management
   - Dashboard with role-specific tiles
   - All Settings pages (System, Account, Users, FX Rates)
   - Enhanced Bale Labels with batch printing

### Remaining Work:
- RLS Testing execution
- End-to-end testing
- Security audit
- Performance optimization
- Documentation
- Deployment preparation

---

---

## ⚠️ CRITICAL DATA INTEGRITY REQUIREMENT

**When any table object (e.g., Warehouse, Company, Customer, Supplier, SKU, Container, etc.) is referenced in another object, it MUST be through a lookup functionality (dropdown/select with foreign key relationships) and NEVER through free text entry.**

### Requirements:

1. **Database Level:**
   - All references to entities must use foreign key constraints (e.g., `warehouse_id uuid REFERENCES warehouses(id)`)
   - Never store entity names or identifiers as free-form text fields

2. **API Level:**
   - Backend endpoints must validate that referenced IDs exist in their respective tables
   - Return clear error messages if invalid IDs are provided
   - Use foreign key lookups to populate related data in responses

3. **UI Level:**
   - All entity references in forms must use dropdown/select components (Autocomplete, Select, etc.)
   - Populate dropdowns from API endpoints that return lists of valid entities
   - Never allow users to type entity names or IDs directly into text fields
   - Show entity names/codes in dropdowns but store/transmit only the UUID/ID

### Examples:

✅ **CORRECT:**
- Warehouse selection: Dropdown populated from `/api/warehouses`, stores `warehouse_id` UUID
- Company selection: Dropdown populated from `/api/companies`, stores `company_id` UUID
- Customer selection: Autocomplete component that searches `/api/customers`, stores `customer_id` UUID

❌ **INCORRECT:**
- Text field where user types warehouse name
- Text field where user types company ID
- Free-form text field for any entity reference

### Rationale:

- **Data Integrity:** Ensures referential integrity and prevents orphaned or invalid references
- **Consistency:** Prevents duplicate entities with slight spelling variations
- **User Experience:** Provides autocomplete/search functionality and prevents typos
- **Maintainability:** Makes it easier to update entity names without breaking references
- **Reporting:** Enables proper joins and aggregations in reports

**This requirement applies to ALL future development and feature additions.**

---

## 11. Platform Setup – Supabase & Vercel

> Global database conventions used throughout both parts:
>
> - All primary keys are `uuid` with `DEFAULT gen_random_uuid()`.
> - All timestamps use `timestamptz` and are stored in **UTC**.
> - All money/amount fields use `numeric(14,2)` unless otherwise noted.
> - All `created_by` columns reference `auth.users.id` (the Supabase Auth user), not `profiles.id`.
> - Business enums (roles, grades, statuses) are implemented as Postgres enums and mirrored as TypeScript string unions.
> - **All entity references (Warehouse, Company, Customer, etc.) must use foreign key constraints (`REFERENCES`) and never be stored as free text.**

Before building features, set up and connect the core cloud resources so Cursor’s generated code has a clear target environment.

1. **Create Supabase project**

   - Create a new Supabase project named something like `254-thrift-avenue`.
   - Note the:
     - **Project URL**
     - **anon public key**
     - **service role key** (server-side only)
   - Enable:
     - Postgres database
     - Auth (email/password)
   - In the SQL editor, you will later paste the generated `database/schema.sql` from this spec.

2. **Create Vercel project and connect GitHub**

   - Create a new Vercel project and link it to the GitHub repo that will host this React + Express app.
   - Configure the following environment variables in Vercel (Production):
     - `SUPABASE_URL` = Supabase project URL (for backend)
     - `SUPABASE_SERVICE_ROLE_KEY` = Supabase service role key (server-side only; never exposed to the client)
     - `NEXT_PUBLIC_SUPABASE_URL` = Supabase project URL (for webapp)
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon public key (for webapp)
     - `EXCHANGE_RATE_API_KEY` = secret key for ExchangeRate API (server-side only)
     - `ALLOWED_ORIGINS` = Comma-separated list of allowed origins for CORS
   - Optionally, reserve placeholders for future config values, for example:
     - `DEFAULT_REPORTING_CURRENCY`
     - `APP_BRAND_NAME` (e.g. `254 Thrift Avenue`).

3. **Local development setup**

   - Clone the GitHub repo locally and open it in Cursor.
   - Create a `.env` file in the root directory with the same Supabase- and FX-related environment variables:
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `EXCHANGE_RATE_API_KEY`
     - `ALLOWED_ORIGINS=http://localhost:3000`
   - Run `npm run setup:env` to automatically generate `webapp/.env.local` with `REACT_APP_` prefixed variables.
   - For the MVP, both local and deployed environments can use the same Supabase project.

---

## 12. Suggested Implementation Order (for CursorAI)

**STATUS: ✅ COMPLETED** - All core features have been implemented as of 2025-01-XX.

1. **Set up React project and Express backend** ✅ COMPLETED

   - ✅ React project with TypeScript in `webapp/` directory.
   - ✅ Express.js project with TypeScript in `backend/` directory.
   - ✅ Supabase client dependencies installed.
   - ✅ Backend dependencies installed.
   - ✅ Supabase client configuration in `webapp/src/services/supabase.ts`.
   - ✅ Database configuration in `backend/src/config/database.ts`.
   - ✅ Express routes structure in `backend/src/routes/`.
   - ✅ Health check endpoint at `/health`.
   - ✅ Both servers run locally (backend on port 3001, webapp on port 3000).

2. **Create Supabase schema** ✅ COMPLETED

   - ✅ `database/schema.sql` generated and applied.
   - ✅ Migrations applied (user_role enum, name split, customers consolidation).
   - ✅ Seed data for currencies, SKUs, warehouses, and app_settings.
   - ✅ All tables verified and queryable.

3. **Implement Auth + Profiles** ✅ COMPLETED

   - ✅ Supabase Auth configured (email/password sign-in).
   - ✅ Login and logout in `webapp/src/pages/auth/LoginPage.tsx`.
   - ✅ `webapp/src/contexts/AuthContext.tsx` managing authentication state.
   - ✅ Backend API route `backend/src/routes/auth.ts` with profile bootstrap.
   - ✅ Profile bootstrap endpoint `/api/auth/bootstrap`.
   - ✅ Role-based layout in `webapp/src/components/layout/Layout.tsx`.
   - ✅ Navigation reads `profiles.role` and `profiles.test_mode_enabled`.
   - ✅ All verification steps completed.

4. **Implement Containers + SKUs + Basic Inventory** ✅ COMPLETED

   - ✅ CRUD for SKUs (`skus` table) - `SKUsPage.tsx`.
   - ✅ CRUD for Containers (`containers` + `container_sku_lots`) - `ContainersPage.tsx`, `ContainerDetailPage.tsx`.
   - ✅ Generate bale records from planned container lots - `/api/containers/:id/generate-bales`.
   - ✅ Printable bale-labels view (1D barcodes) - `BaleLabelsPage.tsx` with batch printing.
   - ✅ All verification steps completed.

5. **Implement Receiving (Scan In)** ✅ COMPLETED

   - ✅ Receiving screen per container - `ReceivingPage.tsx`.
   - ✅ `ScanInput` component integrated.
   - ✅ On scan, updates `bales` (sets `warehouse_id`, `status = 'in_stock'`).
   - ✅ Creates `inventory_movements` rows.
   - ✅ Real-time progress vs planned counts displayed.
   - ✅ All verification steps completed.

6. **Implement Sales Orders (Scan Out) + Invoicing** ✅ COMPLETED

   - ✅ New sale flow with scanning - `NewSalePage.tsx`.
   - ✅ Stores `sales_orders` and `sales_order_lines` tied to companies (customers consolidated).
   - ✅ Printable invoice/receipt - `InvoicePage.tsx` with branding and totals.
   - ✅ Updates bale status to `sold` and creates `inventory_movements`.
   - ✅ All verification steps completed.

7. **Add Reports & Exports** ✅ COMPLETED

   - ✅ Stock report (by warehouse, category, SKU, grade) - `StockReportPage.tsx`.
   - ✅ Container profit report - `ContainerProfitReportPage.tsx`.
   - ✅ Sales report by company and period - `SalesReportPage.tsx`.
   - ✅ CSV/Excel export on all report pages.
   - ✅ Test-mode filtering respected in all reports.
   - ✅ All verification steps completed.

8. **Refine FX handling, Test Mode toggling, and RLS** ✅ MOSTLY COMPLETED

   - ✅ `daily_fx_rates` wired up with per-transaction FX snapshots.
   - ✅ FX Rates management page - `FXRatesPage.tsx` with API fetch functionality.
   - ✅ `is_test` filtering enforced based on `profiles.test_mode_enabled`.
   - ✅ RLS policies added to protect data by user and role.
   - ⚠️ RLS Testing: Infrastructure created, execution pending.
   - ✅ Test-mode users only see/create `is_test = true` records.
   - ✅ Live users only see/create `is_test = false` records.

**Additional Features Implemented (Beyond Original Plan):**

9. **Companies Management** ✅ COMPLETED
   - ✅ Full CRUD for companies and contacts - `CompaniesPage.tsx`.
   - ✅ Customers consolidated into companies.

10. **Deals Management** ✅ COMPLETED
    - ✅ Full CRUD for deals and deal lines - `DealsPage.tsx`.
    - ✅ FX conversion integrated.

11. **Shipments Management** ✅ COMPLETED
    - ✅ Full CRUD for shipments and shipment lines - `ShipmentsPage.tsx`.
    - ✅ Inventory movement integration.

12. **Bills Management** ✅ COMPLETED
    - ✅ Full CRUD for bills - `BillsPage.tsx`.
    - ✅ Payment status tracking and FX conversion.

13. **Dashboard** ✅ COMPLETED
    - ✅ Role-specific dashboard - `DashboardPage.tsx`.
    - ✅ Metrics cards and quick actions.

14. **Settings Pages** ✅ COMPLETED
    - ✅ System Settings - `SystemSettingsPage.tsx`.
    - ✅ Account Settings - `AccountSettingsPage.tsx`.
    - ✅ Users Management - `UsersPage.tsx`.
    - ✅ FX Rates Management - `FXRatesPage.tsx`.

**Remaining Work:**
- ⚠️ RLS Testing execution
- ⚠️ End-to-end testing
- ⚠️ Security audit
- ⚠️ Performance optimization
- ⚠️ Documentation
- ⚠️ Deployment preparation

This implementation order gives Cursor a clear, chronological path: set up platforms (Supabase + Vercel), scaffold the React/Express/Supabase integration, then build vertical slices (containers → receiving → sales → reporting) on top of a solid schema and role model.

---

## 13. Supabase Auth Integration Guide (for CursorAI)

This section provides a concrete, opinionated guide for wiring up Supabase Auth in a React + Express project so that Cursor can generate correct, secure authentication code.

### 13.1 Dependencies

Install the core libraries:

**Webapp (React):**
```bash
npm install @supabase/supabase-js
```

**Backend (Express):**
```bash
npm install @supabase/supabase-js express cors helmet
```

### 13.2 Environment Variables (Recap)

In root `.env` file:

- `SUPABASE_URL` = Supabase project URL (for backend)
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase service role key (server-side only)
- `NEXT_PUBLIC_SUPABASE_URL` = Supabase project URL (for webapp)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon public key (for webapp)

The `scripts/setup-env.js` script automatically generates `webapp/.env.local` with `REACT_APP_` prefixed variables.

Important:

- `SUPABASE_SERVICE_ROLE_KEY` must **never** be exposed to the browser.
- Use the service role key only in backend Express routes.

### 13.3 Client-Side Supabase (React Webapp)

Create a browser client for use in React components (for basic auth operations and client-side reads that respect RLS).

```ts
//webapp/src/services/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

Usage (example in a login form component):

```ts
import { supabase } from '../services/supabase';
await supabase.auth.signInWithPassword({ email, password });
```

### 13.4 Backend Supabase Client (Express API)

For Express route handlers, use the service role client for admin operations or validate JWT tokens from requests.

```ts
//backend/src/config/database.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});
```

For authenticated user operations, validate JWT tokens from request headers:

```ts
//backend/src/middleware/auth.ts
import { supabase } from '../config/database';

export const authenticateUser = async (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const { data: { user }, error } = await supabase.auth.getUser(token);
  // ... validation logic ...
};
```

Use the service role client in Express routes when you need to:

- Perform admin-level operations
- Bypass RLS for system operations
- Validate user tokens

Example (Express route handler):

```ts
import { supabase } from '../config/database';
const { data: { user } } = await supabase.auth.getUser(token);
```

### 13.6 Auth Flow Checklist

Cursor should implement the following basic flows:

1. **Login**

   - Route: `webapp/src/pages/auth/LoginPage.tsx` (React Router route `/login`).
   - Use `supabase.auth.signInWithPassword({ email, password })` from the Supabase client in `webapp/src/services/supabase.ts`.
   - On success, update `AuthContext` and redirect to `/dashboard` using React Router.

2. **Logout**

   - Implement logout in `AuthContext` or a logout button component.
   - Call `supabase.auth.signOut()` from the Supabase client.
   - Clear auth state in context and redirect to `/login` using React Router.

3. **Profile Bootstrapping**

   - After a user logs in for the first time, ensure a `profiles` record exists:
     - Implement a backend API route `backend/src/routes/auth.ts` with endpoint `POST /api/auth/bootstrap` that:
       - Validates JWT token from request header.
       - Uses service role client to check if a `profiles` row exists.
       - If not, inserts a new row with default role and settings.
   - Call this bootstrap endpoint from `AuthContext` after successful login.

4. **Protected Routes**

   - In `webapp/src/App.tsx` or route configuration:
     - Use `AuthContext` to check if user is authenticated.
     - If no user, redirect to `/login` using React Router.
   - Fetch the `profiles` row for the current user via backend API and store in `AuthContext`.
   - Pass role, test-mode flag, and preferences through React context to all components.

5. **Role-Based UI**

   - Use `profiles.role` from `AuthContext` to:
     - Show/hide navigation items (e.g. only admins see "Settings").
     - Gate certain actions (e.g. only managers/admins can change prices).

6. **Test Mode**

   - Use `profiles.test_mode_enabled` from `AuthContext` to:
     - Show a clear banner or badge when Test Mode is on.
     - Include `is_test` filter in all backend API requests.
   - Only admins can toggle a user's `test_mode_enabled` flag via backend API.

### 13.7 Verification Steps

Cursor (or the developer) should verify Supabase Auth is correctly wired by checking:

- A new user can:
  - Sign up or be invited (depending on config).
  - Log in via `/login` page.
  - Trigger profile bootstrapping via backend API and see their role and test-mode in the UI.
- Protected routes redirect to `/login` when not authenticated (React Router).
- Backend API routes validate JWT tokens and enforce RLS through Supabase queries.

With these guidelines, CursorAI has enough detail to generate a robust, secure Supabase Auth integration that works smoothly with the rest of the 254 Thrift Avenue architecture.

---

## 14. Application Components & Modules

This project uses a **separate React frontend and Express backend** architecture:

- The **frontend UI** (React application in `webapp/`) - all pages and components used by end-users
- The **backend API** (Express server in `backend/`) - RESTful API endpoints under `/api/*`

Both can be deployed separately (backend to Vercel serverless functions, webapp to Vercel static hosting) or together.

The application is organized into logical modules and segments:

- **Public / Auth segment**

  - React Router routes such as `/login` in `webapp/src/pages/auth/LoginPage.tsx`.
  - Primarily unauthenticated or minimally authenticated flows.

- **Main Application segment**

  - React Router routes for feature pages (e.g., `/containers`, `/sales/orders`, `/inventory/bales`, `/customers`) in `webapp/src/pages/`.
  - All of these routes require authentication and are protected based on `profiles.role` from `AuthContext`.
  - Pages make HTTP requests to backend API endpoints.

- **API segment**

  - Express route handlers in `backend/src/routes/*` act as the backend API.
  - These routes use the service role Supabase client (`backend/src/config/database.ts`) to read/write data.
  - RBAC, RLS, and Test Mode logic are enforced in Express middleware and route handlers.

- **Admin UI (within the webapp)**

  - Admin-specific pages live under React Router routes such as `/settings/system`, `/settings/users`, or `/settings/warehouses` in `webapp/src/pages/settings/`.
  - Access is restricted to `profiles.role = 'admin'` (and optionally `manager` where appropriate) via `AuthContext` checks.

This structure provides clear separation of concerns (UI vs API vs admin config) with independent deployment options.

---

## 15. Settings & Configuration (User-Level and System-Level)

The application will have a **centralized configuration area** for both:

- **Personal (per-user) settings**, and
- **System-wide (admin) settings**.

### 15.1 System-Wide Settings

Create an `app_settings` table to store global configuration:

**Table: **`` (single-row or keyed by `key`)

- `id` uuid PK (or `key` text PK if using key/value pattern)
- `brand_name` text (e.g. "254 Thrift Avenue")
- `primary_color` text (e.g. hex code)
- `secondary_color` text
- `logo_url` text
- `default_reporting_currency` text (`USD`, `KES`, or `CNY`)
- `default_supply_currency` text
- `default_sales_currency` text
- `invoice_footer_text` text
- `created_at`, `updated_at`

Admins access and edit these via a **System Settings** page, e.g. `/settings/system`:

- Only `admin` (and optionally `manager`) roles can update system settings.
- Changes are applied globally to:
  - Branding (logo, colors, app name)
  - Currency defaults (fallbacks for users who have not customized their preferences)
  - Invoice/receipt templates (e.g. footer text)

CursorAI should:

- Implement a backend API route (e.g. `backend/src/routes/settings.ts`) that fetches `app_settings`.
- Implement a frontend service (e.g. `webapp/src/services/settingsService.ts`) that calls the backend API.
- Use these values in layout components (brand name, logo, theme colors) and in default currency logic via React context or props.

### 15.2 User Personal Settings

Per-user settings are primarily stored in `profiles`, and can be extended if needed:

- `preferred_supply_currency` enum(`USD`,`KES`,`CNY`)
- `preferred_sales_currency` enum(`USD`,`KES`,`CNY`)
- `preferred_reporting_currency` enum(`USD`,`KES`,`CNY`)
- `default_warehouse_id` uuid
- `test_mode_enabled` boolean
- Optional additions (future):
  - `theme_preference` (e.g. `light`, `dark`, `system`)
  - `language` or localization preferences

Users access their own settings via a **My Settings / Account Settings** page, e.g. `/settings/account`:

- All authenticated users can view and edit their own currency preferences and default warehouse.
- Only admins can toggle `test_mode_enabled` for any user (including self) to avoid accidental mixing of test and live contexts.

### 15.3 RBAC and Settings Navigation

RBAC rules for settings:

- **All authenticated users**:

  - See a "Settings" menu item that takes them to `/settings/account` (personal settings).

- **Admins (and optionally managers)**:

  - See additional subsections under Settings, such as:
    - `/settings/system` – branding, global currencies, invoice templates.
    - `/settings/users` – manage user roles and test-mode flags.
    - `/settings/warehouses` – create/edit warehouses.

The navigation component (e.g. `NavBar.tsx`) should:

- Read `profiles.role` from context or props.
- Conditionally render admin-only settings links based on role.

### 15.4 Test Mode vs Production Mode (Per-User Toggle)

Test vs production mode is already supported at the data model level via:

- `profiles.test_mode_enabled` (per-user boolean)
- `is_test` boolean on all transactional tables.

To make this behavior explicit and easy to implement:

- When `profiles.test_mode_enabled = true` for a user:

  - All create operations must set `is_test = true` on new records.
  - All list, report, and dashboard queries must include `WHERE is_test = true`.
  - The UI must show a clear, always-visible indicator (e.g. a red badge labeled "TEST MODE") near the top of the app.

- When `profiles.test_mode_enabled = false` for a user:

  - All create operations must set `is_test = false` on new records.
  - All list, report, and dashboard queries must include `WHERE is_test = false`.

Implementation guidelines:

- Add helper functions in `rbac.ts` or a dedicated `context` hook that:
  - Expose `isTestMode` from the current user profile.
  - Provide a small utility to inject the correct `is_test` filter into Supabase queries.
- Only `admin` users can toggle `test_mode_enabled` for any profile, via an admin UI under `/settings/users`.

This mechanism ensures that:

- Test data and live data are never mixed in reports, dashboards, and workflows.
- Developers and power users can safely experiment in Test Mode without polluting production data.

With these sections, CursorAI has clear guidance on:

- How to structure a single Next.js app with UI, API, and admin functionality.
- How to implement and surface RBAC in navigation and settings.
- How and where to centralize configuration for branding and system behavior.
- How to properly implement and enforce per-user Test Mode using a boolean flag and `is_test` on records.

---

## 16. ExchangeRate API Integration Plan

This section explains how the app will integrate with ExchangeRate API to populate `daily_fx_rates` and keep a stable snapshot of currency exchange rates for USD, KES, and CNY.

### 16.1 Service Overview

- Provider: **ExchangeRate API**
- Plan: Free (approx 1,500 requests per month)
- Authentication: API key passed in the URL
- Example endpoint:

```text
https://v6.exchangerate-api.com/v6/<EXCHANGE_RATE_API_KEY>/latest/USD
```

- Response includes a `conversion_rates` object with keys like `USD`, `KES`, `CNY` and many others.

The Free plan does not provide historical lookups. Instead, the application will store a single FX snapshot per calendar date in `daily_fx_rates` and reference that from all transactions.

### 16.2 Environment Variables

Add the following environment variable in Vercel and in `.env.local`:

- `EXCHANGE_RATE_API_KEY` – the secret key from the ExchangeRate API dashboard

Important:

- This key must only be used in **server-side** code. Never expose it to the browser.

### 16.3 Daily FX Snapshot Logic

FX data will be stored in the existing `daily_fx_rates` table with one row per `rate_date`.

When the system fetches rates for a day, it will:

1. Call the `latest` endpoint for a chosen base currency (for example `USD`).
2. Extract the three rates the business cares about:
   - `USD` to `KES`
   - `USD` to `CNY`
   - Derived `KES` to `CNY` rate
3. Upsert a row into `daily_fx_rates` for `rate_date = current_date`.
4. Return the stored record to the caller.

All purchase, sale, and cost allocation operations will reference a specific `daily_fx_rates.id` so FX behavior is stable over time.

### 16.4 API Route for Manual FX Update

Create a backend Express route handler that allows an admin to fetch and store the rates for today. For example:

```text
backend/src/routes/fxRates.ts
```

Register the route in `backend/src/index.ts`:
```typescript
app.use('/api/fx-rates', fxRateRoutes);
```

**Note:** The actual implementation uses `/api/fx-rates` (not `/api/fx`) and the route file is named `fxRates.ts`.

**Responsibilities:**

- Authenticate the user via Express middleware (`authenticateUser`) and ensure they have the `admin` role.
- Read `EXCHANGE_RATE_API_KEY` from environment variables.
- Make a server-side `fetch` call to the ExchangeRate API `latest` endpoint.
- Parse the JSON response and extract the conversion rates for `USD`, `KES`, and `CNY`.
- Compute the inverse or cross rates needed for `usd_to_kes`, `usd_to_cny`, and `kes_to_cny`.
- Upsert a row into `daily_fx_rates` for `rate_date` using Supabase service role client (using `ON CONFLICT (rate_date) DO UPDATE`).
- Return the saved `daily_fx_rates` record in a standard response shape.

**Example response shape:**

```json
{
  "ok": true,
  "rate": {
    "rate_date": "2025-11-26",
    "usd_to_kes": 153.42,
    "usd_to_cny": 7.21,
    "kes_to_cny": 0.047,
    "created_at": "2025-11-26T10:00:00Z"
  }
}
```

If the upstream API returns an error or the network call fails, the route should:

- Log details to server logs.
- Return a simple error payload such as:

```json
{
  "ok": false,
  "error": "Unable to fetch exchange rates at this time"
}
```

### 16.5 Admin UI for FX Management

Add a simple admin page, for example:

```text
webapp/src/pages/settings/FXRatesPage.tsx
```

React Router route: `/settings/fx-rates`

**Note:** The actual implementation uses `FXRatesPage.tsx` (not `FxSettingsPage.tsx`) and the route is `/settings/fx-rates` (not `/settings/system/fx`).

Features:

- Visible only to users with the `admin` or `manager` role (checked via `AuthContext`).
- Displays the most recent `daily_fx_rates` entry (date and values) fetched from backend API.
- Provides a **Fetch Today's FX Rates** button that:
  - Calls `http://localhost:3001/api/fx-rates/fetch-from-api` (or configured API base URL).
  - Shows success or error messages.

**Note:** The actual endpoint is `/api/fx-rates/fetch-from-api` (not `/api/fx/fetch-latest`).
- Provides a small form/grid that allows admins and managers to:
  - Manually create a new FX row for a specific `rate_date` via backend API.
  - Edit existing FX rows (for example, to correct a mistake or to override the API's values) via backend API.

This keeps control of FX snapshots in the hands of admins and managers, supports both API-driven updates and manual corrections, and avoids unexpected changes to financial data.

### 16.6 Use of FX Snapshots in Transactions

When a purchase, container, bale cost, or sale is created or updated, the backend should:

1. Determine the `rate_date` to use:
   - Usually `current_date` or the user-selected transaction date.
2. Look up the matching `daily_fx_rates` record. If none exists:
   - Option A: create it by calling a shared internal helper that uses the latest known rates for that date.
   - Option B: return a validation error and ask the admin to fetch rates for that date.
3. Store:
   - `original_amount` and `original_currency` as entered.
   - `fx_rate_id` referencing `daily_fx_rates`.
   - Converted amounts in the reporting currency field (`*_reporting_currency`).

This ensures:

- Each transaction is tied to an explicit FX snapshot.
- Later changes in FX do not affect historical totals.

### 16.7 Rate Limit and Scheduling Considerations

- The Free plan permits roughly 1,500 requests per month, which is far above the needs of this system.
- MVP behavior:
  - Only an admin-triggered button is required (no automatic daily cron job).
  - Admins can fetch rates once per day or as needed.
- Future enhancement (optional):
  - Use a scheduled job (for example, Vercel Cron or Supabase Edge functions) to call `http://your-backend-url/api/fx/fetch-latest` once per day.

With this plan, CursorAI has a clear guide for:

- Where to store the API key.
- How to call the ExchangeRate API safely on the server.
- How to map returned data into the `daily_fx_rates` table.
- How to connect FX snapshots to purchases, containers, and sales.
- How to expose a simple, admin-friendly way to keep rates current without background automation.

