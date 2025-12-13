# 254 Thrift Avenue – Global Conventions & Coding Standards

This document defines shared conventions for the 254 Thrift Avenue application so CursorAI can generate consistent SQL, TypeScript, API handlers, and React components.

It complements:
- **Part 1:** 254 Thrift Avenue – System Architecture Blueprint
- **Part 2:** 254 Thrift Avenue – Build & Integration Plan

---

## 1. Database Conventions

1. **Primary keys**
   - All business tables use `uuid` primary keys with:
     - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - Ensure the `pgcrypto` extension is enabled in Supabase for `gen_random_uuid()`.

2. **Timestamps and time zones**
   - All timestamp columns use `timestamptz` (timestamp with time zone).
   - All times are stored in **UTC**.
   - Frontend may display times in the user’s local time zone, but values in the database remain UTC.

3. **Money/amount fields**
   - All monetary amounts use `numeric(14,2)` unless there is a clear need for more precision.
   - Examples: `freight_cost_amount`, `subtotal_amount`, `total_amount`, `landed_cost_reporting_currency`.

4. **Booleans**
   - Boolean flags such as `is_test`, `is_active`, `test_mode_enabled` default to `false` unless otherwise stated.

5. **Foreign keys**
   - All foreign keys use `uuid` and explicitly reference the parent table.
   - Example: `warehouse_id uuid REFERENCES warehouses(id)`.

6. **Created/updated by**
   - `created_by` (and future `updated_by`) always reference `auth.users.id`.
   - `profiles` is used for roles and settings, not as a foreign key target for `created_by`.

7. **Enums**
   - Business enums (roles, grades, statuses, payment methods) are implemented as Postgres enums.
   - TypeScript string unions mirror these enums for type safety.

8. **Soft vs hard deletes**
   - MVP uses **hard deletes** for most tables unless otherwise specified.
   - If soft deletes are added later, use `is_deleted boolean default false` and avoid physical deletion.

---

## 2. API Conventions (Express Route Handlers)

1. **Response envelope**
   - Successful responses:

```ts
export type ApiSuccess<T> = { ok:true; data:T };
export type ApiError = { ok:false; error:string; code?:string };
```

   - All Express route handlers should return either `ApiSuccess<T>` or `ApiError` using `res.json()`.

2. **HTTP status codes**
   - `200` for successful operations
   - `201` for successful resource creation
   - `400` for validation errors or malformed input
   - `401` for unauthenticated access
   - `403` for unauthorized/forbidden actions
   - `404` when a resource is not found
   - `500` for unexpected internal errors

3. **Error handling pattern**
   - Validate input at the top of each handler.
   - If validation fails:
     - Return `400` with `res.status(400).json({ ok:false, error:"Validation failed" })` (or a more specific message).
   - Wrap critical logic in try/catch and use Express error handling middleware.
   - Use `errorHandler` middleware from `backend/src/middleware/errorHandler.ts` for consistent error responses.

4. **Pagination**
   - Query params:
     - `page` (1-based integer, default 1)
     - `pageSize` (integer, default 25, max 100)
   - Response shape:

```ts
export type PagedResult<T> = {
  ok:true;
  data:T[];
  page:number;
  pageSize:number;
  total:number;
};
```

   - Access query params via `req.query` in Express routes.

5. **Auth and RLS**
   - Use `authenticateUser` middleware from `backend/src/middleware/auth.ts` to validate JWT tokens.
   - For RLS-aware queries, use Supabase service role client with proper filtering based on user profile.
   - For admin/system operations, use service role client (`backend/src/config/database.ts`) on the server only.
   - Never expose the service role key to the client.

---

## 3. TypeScript & Project Settings

1. **TypeScript compiler options**
   - Enable strict mode in `tsconfig.json`:
     - `"strict": true`
     - `"noImplicitAny": true`
     - `"strictNullChecks": true`

2. **Supabase types**
   - Generate `Database` types (e.g. `backend/src/types/database.ts` or `webapp/src/types/database.ts`) via Supabase tooling.
   - Derive table row types from `Database` instead of redefining shapes manually:

```ts
export type Bale = Database["public"]["Tables"]["bales"]["Row"];
```

3. **Enums as unions**
   - Mirror Postgres enums as string unions in TypeScript, where needed:

```ts
export type UserRole = "admin" | "manager" | "warehouse_staff" | "accountant" | "viewer";
```

4. **Import organization**
   - Group imports in the order: Node/React, third-party libs, internal modules, relative paths.

---

## 4. React Application Structure

1. **React Router**
   - Use React Router for navigation in `webapp/src/App.tsx`.
   - Define routes for authenticated and public sections.

2. **Route organization**
   - Public routes: `/login` and related authentication pages.
   - Protected routes: `/dashboard`, `/containers`, `/sales`, etc.` - all require authentication.
   - Use `AuthContext` to check authentication status and redirect to `/login` if not authenticated.

3. **Shared layout**
   - `webapp/src/components/layout/Layout.tsx` provides a shared layout that:
     - Reads the authenticated user and profile from `AuthContext`.
     - Applies theme and branding settings.
     - Renders the main navigation and Test Mode banner if applicable.

4. **Directory structure**
   - `webapp/src/components/` for UI components (forms, tables, layout pieces, ScanInput, etc.).
   - `webapp/src/services/` for:
     - Supabase client (`supabase.ts`)
     - Backend API clients (API service functions)
     - Auth helpers
     - FX helpers
     - RBAC helpers
     - Settings/branding helpers
   - `webapp/src/contexts/` for React contexts (AuthContext, ThemeContext, etc.).
   - `webapp/src/pages/` for page components organized by feature.
   - `webapp/src/utils/` for utility functions.

---

## 5. Coding Style Notes

1. **Comments in TypeScript/JavaScript**
   - Use `//This is a comment` without a space after `//`.

2. **Naming conventions**
   - Functions and variables: `camelCase`.
   - React components and classes: `PascalCase`.
   - Files: `PascalCase` for React components (e.g., `LoginPage.tsx`, `ScanInput.tsx`), `camelCase` for utilities and services (e.g., `authService.ts`, `fxService.ts`).
   - Express routes: `camelCase` (e.g., `auth.ts`, `bales.ts`, `containers.ts`).

3. **Scanning utilities**
   - Encapsulate scanner behavior in a reusable `ScanInput` component and related helpers.
   - Keep scanner-specific logic out of business components where possible.

4. **Error surfaces in UI**
   - All forms should show inline validation messages.
   - API errors should be surfaced as toast notifications or inline messages near the action that failed.

---

## 6. Testing (Lightweight MVP Guidance)

1. **Unit tests**
   - Use Vitest or Jest for unit tests.
   - Priority helpers to test:
     - FX conversion logic (`fx.ts`)
     - Test Mode filters
     - RBAC helpers (who can do what)

2. **End-to-end tests (optional for MVP)**
   - Consider Playwright or Cypress for:
     - Login flow
     - Receiving flow (scan in)
     - Sales flow (scan out and invoice generation)

These conventions give CursorAI a clear, consistent target for how to generate schema, code, and APIs for the 254 Thrift Avenue project.

