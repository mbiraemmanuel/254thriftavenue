# Project Overview – 254 Thrift Avenue

254 Thrift Avenue is a family-owned import and wholesale business that buys second-hand clothing and related goods in **45 kg bales** from suppliers in China and resells those bales to merchants in Kenya. The business operates (initially) one primary warehouse in Kenya, with plans to support multiple warehouses in the future. All goods are sold **by the bale** (not by individual pieces) in the MVP.

The goal of this system is to build a **bale-level inventory and sales web application** that:

- Tracks every bale from purchase in China, through container shipment, to warehouse receiving, and finally to sale.
- Supports **multi-warehouse operations** from day one.
- Uses **low-cost handheld barcode scanners** to speed up receiving and sales.
- Handles **multi-currency pricing and costs** (USD, KES, CNY) with daily FX snapshots and accurate margin calculations.
- Provides **role-based access** for admins, managers, warehouse staff, accountants, and read-only viewers.
- Separates **test data from live data** via a Test Mode flag instead of separate environments.

This document is the primary architecture blueprint that CursorAI will use to scaffold the React + Express + Supabase application, generate database schema, and implement API endpoints and UI flows.

Non-goals of the MVP (can be added later):

- Piece-level tracking inside a bale (we only track full bales).
- Advanced offline-first PWA behavior (we only need lightweight pages and basic resilience to spotty internet).
- Automated FX rate ingestion from external APIs (rates can be entered manually in MVP).

---

# 254 Thrift Avenue – Inventory Web App Blueprint

Hybrid spec for building the 254 Thrift Avenue inventory tracking web app in CursorAI.

---

## 1. High-Level Architecture

### 1.1 Tech Stack

- **Frontend**

  - React.js with TypeScript
  - Material-UI for styling and components
  - React Router for navigation
  - Responsive, mobile-friendly (warehouse users on phones/tablets, office users on desktops)
  - Deployed on **Vercel** (static build) or similar hosting

- **Backend**

  - Express.js with TypeScript API server in `backend/src/routes/`
  - RESTful API endpoints under `/api/*`
  - Server-side calls to Supabase with a service role key (via environment variable)
  - JWT token validation for authentication

- **Database & Auth**

  - **Supabase Postgres** as the main data store
  - Supabase Auth for all users (email/password, magic links if desired)
  - Row Level Security (RLS) for multi-warehouse and test/live data separation
  - Database schema and migrations in `database/` directory

- **Repository & Deployment**

  - GitHub for source control
  - Vercel for hosting (React static build for frontend, serverless functions for backend API)
  - Single Supabase + Vercel project to start (prod only), with logical Test Mode inside the app

- **Devices & Scanning**

  - Inexpensive **1D USB/Bluetooth barcode scanners** that behave like keyboards
  - Scanners used with warehouse PCs and mobile devices (Android phones/tablets with Chrome)

### 1.2 MVP Scope

MVP will:

- Track **containers** (20ft) and bale-level inventory
- Track **incoming** (receiving) and **outgoing** (sales/orders) movements
- Handle **multi-warehouse** from day one
- Support **per-user roles and permissions**
- Maintain **per-user activity logs**
- Handle **multi-currency** (USD, KES, CNY) with **daily FX snapshots**
- Implement **Test Mode** vs Live data within the same environment
- Generate printable/PDF **invoices/receipts** for sales

---

## 2. Domain Model Overview

Core concepts:

- Warehouses
- Users & roles
- Currencies & daily FX rates
- Suppliers
- SKUs (global catalog)
- Containers & container SKU lots
- Bales (primary inventory unit)
- Customers
- Sales orders & order lines
- Inventory movements
- Activity logs
- Test vs Live data

---

## 3. Supabase Schema (Conceptual)

### 3.1 Accounts & Roles

**Table: **``

- `id` (uuid, PK, references `auth.users.id`)
- `full_name` text
- `role` enum(`admin`,`manager`,`warehouse_staff`,`accountant`,`viewer`)
- `default_warehouse_id` uuid references `warehouses.id`
- `preferred_supply_currency` enum(`USD`,`KES`,`CNY`)
- `preferred_sales_currency` enum(`USD`,`KES`,`CNY`)
- `preferred_reporting_currency` enum(`USD`,`KES`,`CNY`)
- `test_mode_enabled` boolean default false
- `created_at` timestamptz
- `updated_at` timestamptz

**Table: **``

- `id` uuid PK
- `name` text (e.g. "Nairobi Main DC")
- `code` text unique (e.g. `NRB-01`)
- `location` text
- `is_active` boolean
- `created_at`, `updated_at`

### 3.2 Currencies & FX

**Table: **`` (seed data)

- `code` text PK (`USD`,`KES`,`CNY`)
- `name` text

**Table: **``

- `id` uuid PK
- `rate_date` date (unique)
- `usd_to_kes` numeric
- `usd_to_cny` numeric
- `kes_to_cny` numeric
- `created_at` timestamptz

Usage:

- Each monetary transaction references a `daily_fx_rates.id` for the **FX snapshot** used on that date.
- Store both the **original amount + currency** and the **converted amount in a reporting currency** so values never change when FX moves later.

### 3.3 Suppliers & SKUs

**Table: **``

- `id` uuid PK
- `name` text
- `contact_name` text
- `phone` text
- `email` text
- `country` text
- `notes` text
- `created_at`, `updated_at`

**Table: **`` (global product catalog)

- `id` uuid PK
- `sku_code` text unique (e.g. `LJ`, `CSW`, `MCP`)
- `name` text (e.g. "Ladies Jeans Pants")
- `category` enum(`kids_wear`,`ladies_wear`,`mens_wear`,`home_living`,`bags_accessories`,`premium_creme`)
- `subcategory` text (e.g. "Jeans", "Curtains & Drapes")
- `grade_default` enum(`standard`,`premium`,`extra_premium`,`super_premium`,`grade_one`,`grade_b`,`creme`,`mixed`,`new`)
- `default_bale_weight_kg` numeric
- `default_pieces_per_bale` text (range string like `150–200`)
- `is_active` boolean
- `created_at`, `updated_at`

**Table: **`` (China and Kenya list prices)

- `id` uuid PK
- `sku_id` uuid references `skus`
- `market` enum(`china_list`,`kenya_market`)
- `currency_code` text (`USD` or `KES`)
- `list_price_per_bale` numeric
- `valid_from` date
- `valid_to` date nullable

### 3.4 Containers, Lots & Bales

**Table: **``

- `id` uuid PK
- `container_code` text unique (e.g. shipping container identifier)
- `supplier_id` uuid references `suppliers`
- `warehouse_id` uuid (primary receiving warehouse)
- `eta` date
- `arrival_date` date
- `status` enum(`planned`,`in_transit`,`receiving`,`received`,`closed`)
- Cost fields:
  - `freight_cost_amount` numeric
  - `freight_cost_currency` text
  - `duty_cost_amount` numeric
  - `duty_cost_currency` text
  - `clearing_cost_amount` numeric
  - `clearing_cost_currency` text
  - `local_transport_cost_amount` numeric
  - `local_transport_cost_currency` text
  - `fx_rate_id` uuid references `daily_fx_rates`
  - `total_landed_cost_reporting` numeric (denormalized)
- `is_test` boolean default false
- `created_by` uuid references `auth.users`
- `created_at` timestamptz

**Table: **``

- `id` uuid PK
- `container_id` uuid references `containers`
- `sku_id` uuid references `skus`
- `grade` enum(...)
- `planned_bale_count` int
- `planned_unit_price_amount` numeric (per bale)
- `planned_unit_price_currency` text
- `actual_bale_count` int
- `notes` text

**Table: **`` (primary inventory unit)

- `id` uuid PK
- `bale_code` text unique (this is the **barcode payload**)
- `sku_id` uuid references `skus`
- `grade` enum(...)
- `container_id` uuid references `containers`
- `lot_id` uuid references `container_sku_lots`
- `warehouse_id` uuid (current location)
- `status` enum(`in_stock`,`reserved`,`sold`,`damaged`,`lost`)
- `bale_weight_kg` numeric
- Cost tracking:
  - `purchase_price_amount` numeric (per bale)
  - `purchase_price_currency` text
  - `landed_cost_reporting_currency` numeric (per bale, after cost allocation)
  - `fx_rate_id` uuid references `daily_fx_rates`
- `is_test` boolean
- `created_by` uuid
- `created_at` timestamptz

### 3.5 Customers & Sales

**Table: **``

- `id` uuid PK
- `name` text (contact person)
- `company_name` text
- `phone` text
- `email` text
- `address` text
- `is_active` boolean
- `is_test` boolean
- `created_at`, `updated_at`

**Table: **``

- `id` uuid PK
- `order_number` text unique
- `customer_id` uuid references `customers`
- `warehouse_id` uuid references `warehouses`
- `order_date` timestamptz
- `status` enum(`draft`,`finalized`,`cancelled`)
- Monetary fields:
  - `subtotal_amount` numeric
  - `service_fee_amount` numeric
  - `vat_amount` numeric
  - `total_amount` numeric
  - `currency_code` text (usually `KES`)
  - `fx_rate_id` uuid references `daily_fx_rates`
  - `total_reporting_currency` numeric
- Payment fields:
  - `payment_method` enum(`cash`,`mpesa`,`bank_transfer`,`credit`)
  - `payment_status` enum(`unpaid`,`partial`,`paid`)
  - `payment_details` jsonb (transaction ref, notes, etc)
- `is_test` boolean
- `created_by` uuid
- `created_at` timestamptz

**Table: **``

- `id` uuid PK
- `sales_order_id` uuid references `sales_orders`
- `bale_id` uuid references `bales`
- `sku_id` uuid
- `grade` enum(...)
- `unit_price_amount` numeric
- `unit_price_currency` text
- `line_total_amount` numeric
- `reporting_currency_total` numeric
- `fx_rate_id` uuid references `daily_fx_rates`
- `is_test` boolean

### 3.6 Inventory Movements & Activity Logs

**Table: **``

- `id` uuid PK
- `bale_id` uuid references `bales`
- `warehouse_id` uuid references `warehouses`
- `movement_type` enum(`in`,`out`,`adjustment`)
- `related_container_id` uuid nullable
- `related_sales_order_id` uuid nullable
- `movement_reason` text (`receiving`,`sale`,`transfer`,`damage`,`correction`)
- `quantity` int (for now always 1 per bale)
- `movement_date` timestamptz
- `is_test` boolean
- `created_by` uuid
- `created_at` timestamptz

**Table: **``

- `id` uuid PK
- `user_id` uuid references `auth.users`
- `entity_type` text (`container`,`bale`,`sales_order`,`customer`, etc.)
- `entity_id` uuid
- `action` text (`create`,`update`,`delete`,`approve`, etc.)
- `old_values` jsonb
- `new_values` jsonb
- `created_at` timestamptz

This table satisfies the requirement for **per-user activity logs** in MVP.

---

## 4. Roles, Permissions, and RLS

### 4.1 Roles

Roles (stored in `profiles.role`):

- `admin`
- `manager`
- `warehouse_staff`
- `accountant`
- `viewer`

### 4.2 Role Capabilities

- **Admin**

  - Full CRUD on all entities
  - Configure application: users, warehouses, currencies, FX, settings

- **Manager**

  - Create/edit/delete containers, SKUs, bales, customers, sales
  - Adjust prices and sensitive monetary fields
  - Approve operational changes

- **Warehouse Staff**

  - Create/edit receiving records
  - Scan bales in (receiving) and out (sales)
  - Create/edit sales orders (within allowed field set)
  - Cannot change system configuration, FX, or user roles
  - Price changes and sensitive edits require Manager/Admin

- **Accountant**

  - Read all financial data, export reports
  - Optionally edit monetary fields depending on policy

- **Viewer**

  - Read-only access to non-test, live operational data

### 4.3 Test Mode vs Live

- `profiles.test_mode_enabled` controls whether a user is in "test" or "live" context.
- Each transactional table has `is_test` boolean.
- Queries should enforce `is_test = profiles.test_mode_enabled`.
- UI should show a clear **TEST MODE** badge when enabled:
  - In Test Mode: all new records are created with `is_test = true`, and all lists/reports show only test data.
  - In Live Mode: users only see and create records with `is_test = false`.

RLS policies in Supabase will:

- Restrict access based on `auth.uid()` and `profiles.role`.
- Enforce `is_test` filtering.
- Optionally restrict by `warehouse_id` if needed in future.

---

## 5. Currency & FX Logic

### 5.1 Requirements Recap

- Support **USD, KES, CNY** in all monetary fields.
- Each user has per-user defaults for:
  - Supply-side currency
  - Sales-side currency
  - Reporting currency
- Exchange rates must be **snapshotted per day** and tied to each transaction.
- Historical records must not change when FX rates change later.

### 5.2 Flow

1. **Daily FX Snapshot**

   - Admins and managers are allowed to create or edit FX values in `daily_fx_rates` for each date.
   - They can either:
     - Manually enter/update rates on the FX Settings screen, or
     - Use the **Fetch Today’s FX Rates** action, which pulls values from the ExchangeRate API and saves them.
   - In the future, an automated job could also sync from the API on a schedule, but manual control remains available for corrections and exceptions.

2. **On Data Entry (e.g. purchase or sale)**

   - User selects a currency and enters an amount.
   - Backend determines `rate_date` (usually `current_date` or `order_date`).
   - Backend looks up `daily_fx_rates` row for that date.
   - Backend stores:
     - `amount` and `currency_code` as entered
     - `fx_rate_id` referencing `daily_fx_rates`
     - `*_reporting_currency` (converted using that day’s rate to the chosen reporting currency)

3. **On Reporting**

   - Reports sum the `*_reporting_currency` fields for consistent, stable historical values.

This matches the requirement to "keep the real exchange rate snapshot of each transaction day" and not retroactively change financial history.

---

## 6. Scanner Integration Design

### 6.1 Scanner Type

- Simple USB/Bluetooth **keyboard wedge** scanners
- They act as keyboards, typing the scanned barcode followed by Enter.
- Works on:
  - Warehouse desktop PCs
  - Mobile devices (phones/tablets with Bluetooth scanners or OTG USB)

### 6.2 UI Pattern

On any page that supports scanning:

- Include a dedicated, auto-focused text input (visible or invisible):
  - Scanner types the code into this input
  - Pressing Enter triggers a handler
  - The handler calls a backend API with the scanned value

Pseudo React client component:

```tsx
//webapp/src/components/ScanInput.tsx
import {useRef, useEffect} from "react";

export default function ScanInput({onScan}:{onScan:(value:string)=>void}) {
  const ref = useRef<HTMLInputElement|null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
  });

  return (
    <input
      ref={ref}
      style={{ opacity: 0, position: 'absolute', zIndex: -10 }}
      onBlur={e => e.target.focus()}
      onKeyDown={e => {
        if (e.key === "Enter") {
          const value = (e.target as HTMLInputElement).value.trim();
          if (value) onScan(value);
          (e.target as HTMLInputElement).value = "";
        }
      }}
    />
  );
}
```

- `onScan` then calls the backend API endpoint such as `http://localhost:3001/api/bales/scan` (or configured API base URL) with the scanned `bale_code` and a context (`receiving`, `sale`, etc.).

### 6.3 Barcode Payload

- For MVP, encode only the **bale\_code**.
  - Example: `NRB01-CSW-000123` (warehouse code + SKU + sequential number)
- All other metadata (SKU, container, grade, order) is looked up by the backend using `bale_code`.

---

## 7. Key User Flows

### 7.1 Login & Dashboard

- User logs in via Supabase Auth.
- App fetches `profiles` entry and:
  - Determines `role`
  - Checks `test_mode_enabled`
  - Determines currency preferences
- UI displays role-specific dashboard tiles, for example:
  - Warehouse staff: Receive Container, Scan Sale, View Stock
  - Manager/Admin: Containers, SKUs & Prices, Reports
  - Accountant: Sales, Profit, Exports

### 7.2 Create Container (Purchase in China)

1. Admin/Manager navigates to **Containers > New**.
2. Form fields:
   - Supplier
   - Container code
   - Target warehouse
   - ETA
   - FX snapshot date (default to today)
   - Freight, duty, clearing, local transport costs (each with currency pickers)
3. Under the header, a table to define **SKU lots**:
   - SKU (dropdown from `skus`)
   - Grade
   - Planned bale count
   - Planned purchase price per bale (with currency)
4. Save action creates:
   - `containers` row with status `planned`
   - `container_sku_lots` rows for each SKU
   - All records flagged with `is_test` depending on user profile

### 7.3 Generate Bale Labels

From a planned container screen:

- Action: **Generate Bale Labels**
- System:
  - For each planned bale, create a `bales` row with:
    - `bale_code`
    - `container_id`, `sku_id`, `grade`
    - `status = in_transit`
  - Produce a downloadable **label PDF** with 1D barcodes and text (SKU name, grade, etc.).
- Labels are printed and applied to bales in Kenya.

### 7.4 Receive Container (Warehouse Flow)

Warehouse receiving screen:

- Select Container
- Display planned contents summary (SKUs, counts)
- Activate **ScanInput** component

Flow:

1. Staff scans each bale barcode as it is unloaded.
2. For each scan, backend:
   - Finds `bales` row by `bale_code`
   - Verifies `container_id` matches selected container
   - Sets `warehouse_id`
   - Changes `status` from `in_transit` to `in_stock`
   - Creates `inventory_movements` record (type `in`, reason `receiving`)
   - Increments `actual_bale_count` in `container_sku_lots`
3. UI shows real-time progress:
   - Total scanned vs expected
   - Over/under by SKU and grade
4. Manager marks container as **Received** when done.

### 7.5 Sell Bales (Sales Order Creation)

1. Warehouse staff/manager selects **New Sale**.
2. Choose an existing customer or create a new one with:
   - Name, company, phone, email, address
3. Select warehouse
4. Activate scanning:
   - Each scanned bale:
     - Validates bale is `in_stock` at the selected warehouse
     - Fetches SKU, grade, reference price
     - Adds a line to the draft order with editable unit price (based on role)
5. Enter:
   - Payment method (`cash`,`mpesa`,`bank_transfer`,`credit`)
   - Service fees
   - VAT (optional, as percent or absolute)
6. App computes:
   - Subtotal
   - VAT
   - Service fee
   - Grand total
7. On **Finalize**:
   - Create `sales_orders` and `sales_order_lines`
   - Update `bales.status` to `sold`
   - Create `inventory_movements` rows (type `out`, reason `sale`)
8. Generate a printable/PDF **invoice/receipt** with:
   - 254 Thrift Avenue branding
   - Order number, date, customer details
   - Line items (bales with SKU/category/grade)
   - Totals, VAT, payment details

### 7.6 Reports & Exports

Initial reports:

- **Stock Report**

  - For each warehouse, category, SKU, grade:
    - Count of `bales` where `status = in_stock` and `is_test = false`

- **Profit by Container**

  - For a given container:
    - Sum of sales totals for bales from that container
    - Minus total landed cost of those bales

- **Sales by Customer / Period**

  - Using `sales_orders` and `sales_order_lines`

Every report screen should support:

- Export to CSV
- Export to Excel

All reports should respect `is_test` filter based on user profile.

---

## 8. API Design (Express Routes)

Use Express.js with route handlers in `backend/src/routes/`.

### 8.1 Example Route Structure

```text
backend/
  src/
    routes/
      auth.ts                 //profile fetch, role resolution
      skus.ts                 //GET (list), POST (create)
      containers.ts           //GET (list), POST (create)
      containers.ts           //GET /:id (detail), PATCH /:id (update)
      bales.ts                //POST /scan (scan handling)
      sales.ts                //GET /orders, POST /orders
      sales.ts                //GET /orders/:id, PATCH /orders/:id
```

Routes are registered in `backend/src/index.ts` using Express Router:
- `app.use('/api/auth', authRoutes)`
- `app.use('/api/skus', skuRoutes)`
- `app.use('/api/containers', containerRoutes)`
- `app.use('/api/bales', baleRoutes)`
- `app.use('/api/sales', salesRoutes)`

### 8.2 Example: Express Route `/api/bales/scan`

**File**: `backend/src/routes/bales.ts`

```typescript
import { Router } from 'express';
import { authenticateUser } from '../middleware/auth';
import { supabase } from '../config/database';

const router = Router();

router.post('/scan', authenticateUser, async (req, res) => {
  const { baleCode, context, warehouseId, salesOrderId } = req.body;
  
  // Look up bales by bale_code with is_test based on user profile
  // ... implementation logic ...
  
  res.json({
    ok: true,
    data: {
      id: "...",
      bale_code: "NRB01-CSW-000123",
      sku: { /* ... */ },
      grade: "extra_premium",
      status: "in_stock"
    }
  });
});

export default router;
```

- **Request Body**

```json
{
  "baleCode": "NRB01-CSW-000123",
  "context": "receiving", // or "sale" or "adjustment"
  "warehouseId": "...",   
  "salesOrderId": "..."   
}
```

- **Logic (rough)**

  - Look up `bales` by `bale_code` with `is_test` based on user profile.
  - If `context = "receiving"`:
    - Ensure bale belongs to the selected container (from UI)
    - Update `bales.warehouse_id`, `bales.status = 'in_stock'`
    - Create `inventory_movements` row
  - If `context = "sale"`:
    - Ensure bale is in stock at the selected warehouse
    - Return bale details so frontend can add a line to `sales_orders`

- **Response (example)**

```json
{
  "ok": true,
  "data": {
    "id": "...",
    "bale_code": "NRB01-CSW-000123",
    "sku": {
      "id": "...",
      "sku_code": "CSW",
      "name": "Children Summer Wear",
      "category": "kids_wear"
    },
    "grade": "extra_premium",
    "status": "in_stock"
  }
}
```

---

## 9. Frontend Project Structure (React Application)

Suggested project structure for the repo:

```text
254-thrift-avenue/
  README.md
  package.json
  backend/                 //Express API server
    src/
      routes/              //API route handlers
      services/            //Business logic
      middleware/          //Auth, error handling
      config/              //Database config
  webapp/                  //React frontend
    src/
      pages/
        auth/
          LoginPage.tsx
        dashboard/
          DashboardPage.tsx
        containers/
          ContainersPage.tsx
          NewContainerPage.tsx
          ContainerDetailPage.tsx
        sales/
          OrdersPage.tsx
          NewOrderPage.tsx
          OrderDetailPage.tsx
        inventory/
          BalesPage.tsx
        customers/
          CustomersPage.tsx
      components/
        ScanInput.tsx
        Layout.tsx
        NavBar.tsx
        DataTable.tsx
      services/
        supabase.ts        //Supabase client
        apiClient.ts       //Backend API client (Axios/fetch)
        authService.ts     //Auth helpers
        fxService.ts       //FX lookup, conversion helpers
        rbac.ts            //Role-based permissions
        scanner.ts         //Scanner utilities
      contexts/
        AuthContext.tsx
        ThemeContext.tsx
      utils/
        //Utility functions
  database/
    schema.sql             //Generated from this spec
    migrations/           //Database migration files
    seed.sql              //Initial data for currencies, roles, etc.
  scripts/
    setup-env.js          //Environment variable setup
```

---

## 10. Branding & UX Notes

- App name: **254 Thrift Avenue**
- Branded header with logo and app name
- Color palette: simple, high-contrast for warehouse use (e.g., dark text on light background, clear accent color)
- Mobile views:
  - Large tap targets
  - Minimal fields per screen for warehouse flows
- Desktop views:
  - Data tables with filters and sorting
