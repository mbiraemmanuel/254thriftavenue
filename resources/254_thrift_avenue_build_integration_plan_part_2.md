# 254 Thrift Avenue – Build & Integration Plan (Part 2)

> This is **Part 2 of 2**. Part 1 is **“254 Thrift Avenue – System Architecture Blueprint”**, which defines the domain model, schema, user flows, and scanner design. This document focuses on platform setup, implementation order, auth integration, app structure, settings, and FX integration.

This document continues from **“254 Thrift Avenue – System Architecture Blueprint (Part 1)”** and focuses on:

- Cloud platform setup (Supabase + Vercel)
- Implementation order for CursorAI
- Supabase Auth integration
- Application components & modules
- Settings and configuration (system + user)
- ExchangeRate API integration plan

Refer to Part 1 for the core domain model, schema, roles, scanner design, and user flows.

---

## 11. Platform Setup – Supabase & Vercel

> Global database conventions used throughout both parts:
>
> - All primary keys are `uuid` with `DEFAULT gen_random_uuid()`.
> - All timestamps use `timestamptz` and are stored in **UTC**.
> - All money/amount fields use `numeric(14,2)` unless otherwise noted.
> - All `created_by` columns reference `auth.users.id` (the Supabase Auth user), not `profiles.id`.
> - Business enums (roles, grades, statuses) are implemented as Postgres enums and mirrored as TypeScript string unions.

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

1. **Set up React project and Express backend**

   - Initialize a React project with TypeScript in `webapp/` directory.
   - Initialize an Express.js project with TypeScript in `backend/` directory.
   - Install Supabase client dependencies in webapp:
     - `@supabase/supabase-js`
   - Install backend dependencies:
     - `express`, `@supabase/supabase-js`, `cors`, `helmet`, etc.
   - Add Supabase client configuration in `webapp/src/services/supabase.ts` using `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY`.
   - Implement database configuration in `backend/src/config/database.ts` that uses `SUPABASE_SERVICE_ROLE_KEY` for admin operations.
   - Set up Express routes structure in `backend/src/routes/`.
   - Verify that a simple test API route (e.g. `GET /api/health`) can query Supabase and return a success response.
   - Confirm both backend and webapp can run locally (backend on port 3001, webapp on port 3000).

2. **Create Supabase schema**

   - Use Part 1 of the spec to generate `database/schema.sql` and apply migrations in the Supabase SQL editor.
   - Seed `currencies` and a small set of test SKUs and warehouses.
   - Verify that querying these tables from a local script or Express API route returns expected seed data.

3. **Implement Auth + Profiles**

   - Configure Supabase Auth (email/password sign-in) in the Supabase dashboard.
   - Decide whether signups are open or invite-only (recommended: invite-only for staff).
   - Implement login and logout in `webapp/src/pages/auth/LoginPage.tsx` using Supabase client directly.
   - Create `webapp/src/contexts/AuthContext.tsx` to manage authentication state.
   - Create backend API route `backend/src/routes/auth.ts` with profile bootstrap endpoint.
   - On first successful login, ensure a `profiles` row exists for each `auth.users` entry (via backend API endpoint `/api/auth/bootstrap`).
   - Implement a basic role-based layout in `webapp/src/components/layout/Layout.tsx` and navigation that reads `profiles.role` and `profiles.test_mode_enabled` from AuthContext.
   - Verify that:
     - A new user can log in
     - A `profiles` record is created via backend API
     - The UI reflects the correct role and test-mode status.

4. **Implement Containers + SKUs + Basic Inventory**

   - CRUD for SKUs (`skus` table).
   - CRUD for Containers (`containers` + `container_sku_lots`).
   - Generate bale records from planned container lots (`bales` table).
   - Create a printable bale-labels view (1D barcodes) for stick-on labels.
   - Verify that creating a container results in the correct rows in `containers`, `container_sku_lots`, and `bales` (where applicable).

5. **Implement Receiving (Scan In)**

   - Build a receiving screen per container with the `ScanInput` component.
   - On scan, update `bales` (set `warehouse_id`, `status = 'in_stock'`) and insert `inventory_movements` rows.
   - Show real-time progress vs planned counts.
   - Verify with test scans that bale statuses and inventory movements are correctly written to the database.

6. **Implement Sales Orders (Scan Out) + Invoicing**

   - New sale flow with scanning to add bales to a draft sales order.
   - Store `sales_orders` and `sales_order_lines` tied to customers.
   - Generate a printable/PDF invoice/receipt with branding and totals (including VAT and service fees).
   - Verify that scanning bales into an order updates bale status to `sold` and creates the correct `inventory_movements`.

7. **Add Reports & Exports**

   - Stock report (by warehouse, category, SKU, grade; only `is_test = false`).
   - Container profit report (sales minus landed cost for all bales in a container).
   - Sales report by customer and period.
   - Add CSV/Excel export to key report pages.
   - Verify that exported data matches on-screen data and respects test-mode filtering.

8. **Refine FX handling, Test Mode toggling, and RLS**

   - Wire up `daily_fx_rates` and per-transaction FX snapshots.
   - Enforce `is_test` filtering based on `profiles.test_mode_enabled` in all data-access functions.
   - Add Supabase RLS policies to protect data by user and role.
   - Verify that:
     - Test-mode users only see and create `is_test = true` records.
     - Live users only see and create `is_test = false` records.
     - RLS prevents unauthorized access when queried directly from the client.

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
backend/src/routes/fx.ts
```

Register the route in `backend/src/index.ts`:
```typescript
app.use('/api/fx', fxRoutes);
```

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
webapp/src/pages/settings/FxSettingsPage.tsx
```

React Router route: `/settings/system/fx`

Features:

- Visible only to users with the `admin` or `manager` role (checked via `AuthContext`).
- Displays the most recent `daily_fx_rates` entry (date and values) fetched from backend API.
- Provides a **Fetch Today's FX Rates** button that:
  - Calls `http://localhost:3001/api/fx/fetch-latest` (or configured API base URL).
  - Shows success or error messages.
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

