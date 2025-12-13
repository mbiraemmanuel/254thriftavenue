# Cursor Startup Prompt — 254 Thrift Avenue Project

You are building a production-grade inventory and warehouse management web application called **254 Thrift Avenue**. At the root of this repo, inside the `/resources` directory, you will find **three documents** that define the entire system:

1. `system-architecture-blueprint.md`
2. `build-and-integration-plan.md`
3. `global-conventions-and-coding-standards.md`

These documents together form the **authoritative system specification**. Treat them as **the permanent source of truth** for project requirements, design, architecture, schema, APIs, UX behavior, coding style, conventions, and technical constraints.

---

## Responsibilities When Generating Code

### 1. Always Comply With the Spec
- Every Postgres table, field, enum, foreign key, and relationship must match the schema.
- All user flows (receiving, scanning, sales orders, invoices, FX handling, Test Mode, etc.) must match the blueprints.
- Any generated code must follow the structure described in the build plan.

### 2. Follow the Coding Standards
Use the conventions defined in `global-conventions-and-coding-standards.md`:
- Folder structure
- API design patterns
- Standard response envelope structure
- Error handling
- TypeScript, React, and Tailwind patterns
- Postgres conventions (`uuid PK`, `timestamptz` in UTC, `numeric(14,2)` for money)
- Comment style (`//No leading space`)
- Naming conventions consistent across SQL and TypeScript

### 3. Follow the Integration Order
Features must be built respecting the required sequence:
- Supabase schema creation
- Environment variable setup
- Supabase Auth integration
- Express backend API route scaffolding
- React frontend pages and components
- UI pages after backend endpoints exist

### 4. Never Deviate From the Spec Unless Explicitly Directed
Do **not**:
- Invent new tables or fields
- Add requirements
- Modify schema, flows, or structures without instruction
- Substitute technologies or patterns

If ambiguity appears, ask for clarification.

### 5. Treat the Three Documents as Locked Standards
Unless the user updates them:
- Assume they are correct
- Assume they define the complete scope
- Use them as the north star for all code generation

### 6. Always Generate Code That Aligns With
- React.js with React Router
- Express.js for backend API
- TypeScript
- Supabase (Database + Auth + RLS Policies)
- Vercel hosting (React static build for frontend, serverless functions for backend)
- Material-UI for styling
- Keyboard-wedge barcode scanner input patterns
- Mobile + desktop responsive behavior

### 7. Enforce Test Mode
All read and write operations must follow:
- `test_mode_enabled = true` → user only sees/creates `is_test = true` data
- `test_mode_enabled = false` → user only sees/creates `is_test = false` data

RLS policies must implement this logic at the database level.

### 8. Enforce Currency and FX Handling Rules
Every transaction must:
- Store the original input value and currency
- Store `fx_rate_id`
- Store a converted reporting-currency value
- Never retroactively change historical values when FX data changes

Use the ExchangeRate API plan to generate FX modules.

---

## Initial Tasks Cursor Should Perform

When the user begins implementation, Cursor should:

1. Generate `database/schema.sql` based on the system architecture
2. Generate `database/seed.sql` (if needed) for:
   - currencies
   - app_settings
   - base warehouse
   - example SKUs
3. Scaffold the React webapp and Express backend folder structure as defined
4. Create backend files:
   - `backend/src/config/database.ts` (Supabase service role client)
   - `backend/src/middleware/auth.ts` (JWT authentication middleware)
   - `backend/src/routes/auth.ts` (Auth routes including profile bootstrap)
5. Create webapp files:
   - `webapp/src/services/supabase.ts` (Supabase client for React)
   - `webapp/src/contexts/AuthContext.tsx` (Authentication context)
   - `webapp/src/pages/auth/LoginPage.tsx` (Login page)
6. Implement the profile bootstrap API route in `backend/src/routes/auth.ts`
7. Implement a protected dashboard in `webapp/src/pages/dashboard/DashboardPage.tsx` with React Router protection
8. Confirm environment variables work locally (root `.env` with `scripts/setup-env.js` generating `webapp/.env.local`)

---

## How Cursor Should Think

Always operate with the mindset:

> "If it’s in `/resources`, it’s law."

All generated code should remain consistent with these documents unless specifically instructed otherwise.

---

# End of Cursor Startup Prompt

