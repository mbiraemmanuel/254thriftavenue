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
   - In the SQL editor, you will later paste the generated `schema.sql` from this spec.

2. **Create Vercel project and connect GitHub**

   - Create a new Vercel project and link it to the GitHub repo that will host this Next.js app.
   - Choose the **Next.js** framework preset.
   - Configure the following environment variables in Vercel (Production):
     - `NEXT_PUBLIC_SUPABASE_URL` = Supabase project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon public key
     - `SUPABASE_SERVICE_ROLE_KEY` = Supabase service role key (server-side only; never exposed to the client)
     - `EXCHANGE_RATE_API_KEY` = secret key for ExchangeRate API (server-side only)
   - Optionally, reserve placeholders for future config values, for example:
     - `DEFAULT_REPORTING_CURRENCY`
     - `APP_BRAND_NAME` (e.g. `254 Thrift Avenue`).

3. **Local development setup**

   - Clone the GitHub repo locally and open it in Cursor.
   - Create a `.env.local` file with the same Supabase- and FX-related environment variables:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `EXCHANGE_RATE_API_KEY`
   - For the MVP, both local and deployed environments can use the same Supabase project.

---

## 12. Suggested Implementation Order (for CursorAI)

1. **Set up Next.js project and basic integration**

   - Initialize a Next.js App Router project with TypeScript and Tailwind in the linked GitHub repo.
   - Install Supabase client dependencies:
     - `@supabase/supabase-js`
     - Optionally `@supabase/auth-helpers-nextjs` for easier auth handling.
   - Add Supabase client configuration using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Implement a small server-side utility that uses `SUPABASE_SERVICE_ROLE_KEY` for API routes.
   - Verify that a simple test API route (e.g. `/api/health`) can query Supabase and return a success response.
   - Confirm Vercel is correctly deploying the app on pushes to the main branch.

2. **Create Supabase schema**

   - Use Part 1 of the spec to generate `schema.sql` and apply migrations in the Supabase SQL editor.
   - Seed `currencies` and a small set of test SKUs and warehouses.
   - Verify that querying these tables from a local script or simple Next.js API route returns expected seed data.

3. **Implement Auth + Profiles**

   - Configure Supabase Auth (email/password sign-in) in the Supabase dashboard.
   - Decide whether signups are open or invite-only (recommended: invite-only for staff).
   - Implement login and logout using Supabase Auth helpers.
   - On first successful login, ensure a `profiles` row exists for each `auth.users` entry (via edge function, RPC, or an API route that runs once per session).
   - Implement a basic role-based layout and navigation that reads `profiles.role` and `profiles.test_mode_enabled`.
   - Verify that:
     - A new user can log in
     - A `profiles` record is created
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

This implementation order gives Cursor a clear, chronological path: set up platforms (Supabase + Vercel), scaffold the Next.js/Supabase integration, then build vertical slices (containers → receiving → sales → reporting) on top of a solid schema and role model.

---

## 13. Supabase Auth Integration Guide (for CursorAI)

This section provides a concrete, opinionated guide for wiring up Supabase Auth in a Next.js App Router project so that Cursor can generate correct, secure authentication code.

### 13.1 Dependencies

Install the core libraries:

```bash
pnpm add @supabase/supabase-js @supabase/auth-helpers-nextjs
# or
npm install @supabase/supabase-js @supabase/auth-helpers-nextjs
```

### 13.2 Environment Variables (Recap)

In Vercel (and `.env.local`):

- `NEXT_PUBLIC_SUPABASE_URL` = Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon public key
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase service role key (server-side only)

Important:

- `SUPABASE_SERVICE_ROLE_KEY` must **never** be exposed to the browser.
- Use the service role key only in server-only contexts (Next.js route handlers, server actions, or backend utilities).

### 13.3 Client-Side Supabase (Browser)

Create a browser client for use in client components (for basic auth operations and client-side reads that respect RLS).

```ts
//lib/supabaseClient.ts
"use client";

import {createBrowserClient} from "@supabase/auth-helpers-nextjs";

export function getSupabaseBrowserClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
```

Usage (example in a login form component):

```ts
const supabase = getSupabaseBrowserClient();
await supabase.auth.signInWithPassword({ email, password });
```

### 13.4 Server-Side Supabase (Next.js App Router)

For server components, route handlers, and server actions, use the helpers that integrate with Next.js cookies.

```ts
//lib/supabaseServer.ts
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/auth-helpers-nextjs";

export function getSupabaseServerClient() {
  const cookieStore = cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: () => cookieStore,
  });
}
```

Use this in server components and route handlers when you need to:

- Read the current authenticated user
- Run RLS-protected queries

Example (server component or server action):

```ts
const supabase = getSupabaseServerClient();
const {
  data: { user },
} = await supabase.auth.getUser();
```

### 13.5 Admin Supabase Client (Service Role)

For admin-level operations (e.g. background tasks, system-level updates), create a separate admin client that uses the service role key. This must only run server-side.

```ts
//lib/supabaseAdmin.ts
import {createClient} from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});
```

Use `supabaseAdmin` only in:

- API route handlers under `/app/api`
- Server actions
- Background jobs

Never import `supabaseAdmin` into client components.

### 13.6 Auth Flow Checklist

Cursor should implement the following basic flows:

1. **Login**

   - Route: `/login` (under `(auth)` segment).
   - Use `supabase.auth.signInWithPassword({ email, password })` from the browser client.
   - On success, redirect to `/dashboard`.

2. **Logout**

   - Route: `/api/auth/logout` or a server action.
   - Call `supabase.auth.signOut()` (server or client helper) and redirect to `/login`.

3. **Profile Bootstrapping**

   - After a user logs in for the first time, ensure a `profiles` record exists:
     - Implement an API route like `/api/profile/bootstrap` that:
       - Uses `getSupabaseServerClient()` to get the current user.
       - Checks if a `profiles` row exists.
       - If not, inserts a new row with default role and settings.
   - Call this bootstrap route from a server layout or an initial server component in `(dashboard)`.

4. **Protected Routes**

   - In the root layout for authenticated sections (e.g. `(dashboard)`):
     - Use `getSupabaseServerClient()`.
     - Call `supabase.auth.getUser()`.
     - If no user, redirect to `/login`.
   - Fetch the `profiles` row for the current user and pass role, test-mode flag, and preferences into the React tree via context or props.

5. **Role-Based UI**

   - Use `profiles.role` to:
     - Show/hide navigation items (e.g. only admins see "Settings").
     - Gate certain actions (e.g. only managers/admins can change prices).

6. **Test Mode**

   - Use `profiles.test_mode_enabled` to:
     - Show a clear banner or badge when Test Mode is on.
     - Filter all Supabase queries to `is_test = true` when on, and `is_test = false` when off.
   - Only admins can toggle a user’s `test_mode_enabled` flag.

### 13.7 Verification Steps

Cursor (or the developer) should verify Supabase Auth is correctly wired by checking:

- A new user can:
  - Sign up or be invited (depending on config).
  - Log in via `/login`.
  - Trigger profile bootstrapping and see their role and test-mode in the UI.
- Protected routes redirect to `/login` when not authenticated.
- Queries made via `getSupabaseServerClient()` respect RLS and only return rows allowed for that user.

With these guidelines, CursorAI has enough detail to generate a robust, secure Supabase Auth integration that works smoothly with the rest of the 254 Thrift Avenue architecture.

---

## 14. Application Components & Modules

This project will use a **single Next.js application** that contains both:

- The **frontend UI** (all pages and components used by end-users), and
- The **backend API** (Next.js route handlers under `/app/api/*`), all deployed together on Vercel.

There is **no need for a separate admin app or separate backend service** in the MVP. Instead, the app will be organized into logical modules and segments:

- **Public / Auth segment**

  - Routes under `(auth)` such as `/login`.
  - Primarily unauthenticated or minimally authenticated flows.

- **Main Application segment**

  - Routes under `(dashboard)` and feature directories (e.g., `/containers`, `/sales/orders`, `/inventory/bales`, `/customers`).
  - All of these routes require authentication and are protected based on `profiles.role`.

- **API segment**

  - Next.js route handlers under `/app/api/*` act as the backend API.
  - These routes use the server-side Supabase clients (`getSupabaseServerClient` and `supabaseAdmin`) to read/write data.
  - RBAC, RLS, and Test Mode logic are enforced here as well.

- **Admin UI (within the same app)**

  - Admin-specific pages live under routes such as `/settings/system`, `/settings/users`, or `/settings/warehouses`.
  - Access is restricted to `profiles.role = 'admin'` (and optionally `manager` where appropriate).

This structure provides clear separation of concerns (UI vs API vs admin config) while keeping deployment and integration simple.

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

- Implement a small settings service (e.g. `lib/settings.ts`) that fetches and caches `app_settings` for server components.
- Use these values in layout components (brand name, logo, theme colors) and in default currency logic.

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

Create a server-side route handler that allows an admin to fetch and store the rates for today. For example:

```text
/app/api/fx/fetch-latest/route.ts
```

**Responsibilities:**

- Authenticate the user and ensure they have the `admin` role.
- Read `EXCHANGE_RATE_API_KEY` from environment variables.
- Make a server-side `fetch` call to the ExchangeRate API `latest` endpoint.
- Parse the JSON response and extract the conversion rates for `USD`, `KES`, and `CNY`.
- Compute the inverse or cross rates needed for `usd_to_kes`, `usd_to_cny`, and `kes_to_cny`.
- Upsert a row into `daily_fx_rates` for `rate_date` (using `ON CONFLICT (rate_date) DO UPDATE`).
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
/settings/system/fx
```

Features:

- Visible only to users with the `admin` or `manager` role.
- Displays the most recent `daily_fx_rates` entry (date and values).
- Provides a **Fetch Today’s FX Rates** button that:
  - Calls `/api/fx/fetch-latest`.
  - Shows success or error messages.
- Provides a small form/grid that allows admins and managers to:
  - Manually create a new FX row for a specific `rate_date`.
  - Edit existing FX rows (for example, to correct a mistake or to override the API’s values).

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
  - Use a scheduled job (for example, Vercel Cron or Supabase Edge functions) to call `/api/fx/fetch-latest` once per day.

With this plan, CursorAI has a clear guide for:

- Where to store the API key.
- How to call the ExchangeRate API safely on the server.
- How to map returned data into the `daily_fx_rates` table.
- How to connect FX snapshots to purchases, containers, and sales.
- How to expose a simple, admin-friendly way to keep rates current without background automation.

