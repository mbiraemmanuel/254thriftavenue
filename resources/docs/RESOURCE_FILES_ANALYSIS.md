# Resource Files Analysis & Updates

## Date: 2025-01-XX
## Purpose: Document discrepancies between resource files and actual implementation

---

## Key Findings

### 1. **Database Schema Changes Not Reflected**

#### ✅ **Actual Implementation:**
- **Profiles table**: Uses `first_name`, `middle_initial`, `last_name` (migrated from `full_name`)
- **Companies table**: Consolidated customers into companies with `company_type` enum
- **No customers table**: Customers were consolidated into companies
- **No suppliers table**: Suppliers are companies with `company_type = 'supplier'`

#### ❌ **Outdated in Resources:**
- `schema_and_seed_sql.sql` still has separate `customers` and `suppliers` tables
- `seed_sql.sql` references old schema
- `supabase_profile_bootstrap_function.sql` uses `full_name`
- `database_schema` file shows old structure

### 2. **Folder Structure Outdated**

#### ✅ **Actual Implementation:**
- Backend routes: `auth.ts`, `skus.ts`, `containers.ts`, `bales.ts`, `sales.ts`, `customers.ts` (legacy), `fxRates.ts`, `appSettings.ts`, `dashboard.ts`, `inventory.ts`, `companies.ts`, `deals.ts`, `shipments.ts`, `bills.ts`, `users.ts`, `warehouses.ts`, `receiving.ts`, `reports.ts`
- Frontend pages: All major pages implemented (Dashboard, Inventory, Companies, Deals, Shipments, Bills, SKUs, Containers, Receiving, Sales, Reports, Settings, Warehouses, Bale Labels)
- Services: `apiClient.ts`, `supabase.ts`, `exchangeRateService.ts` (backend)

#### ❌ **Outdated in Resources:**
- `folder_structure.txt` shows incomplete structure
- Missing many routes and pages
- Shows `fx.ts` instead of `fxRates.ts`
- Shows `settings.ts` instead of `appSettings.ts`

### 3. **Build Plan Status**

#### ✅ **Completed Features:**
- All 6 unfinished menu items (Dashboard, Inventory, Companies, Deals, Shipments, Bills)
- Bale labels printing with batch functionality
- FX Rates management with API fetch
- All reports (Stock, Sales, Container Profit) with CSV/Excel export
- Settings pages (System, Account, Users, FX Rates)
- Receiving flow with scanning
- Sales flow with scanning and invoicing

#### ⚠️ **Partially Complete:**
- RLS Testing: Infrastructure created, execution pending

#### ❌ **Not Started:**
- End-to-end testing
- Security audit
- Performance optimization
- Documentation
- Deployment preparation

### 4. **API Route Naming**

#### ✅ **Actual:**
- `/api/fx-rates` (not `/api/fx`)
- `/api/app-settings` (not `/api/settings`)
- `/api/customers` (legacy, should be deprecated in favor of `/api/companies`)

### 5. **Frontend Page Naming**

#### ✅ **Actual:**
- `FXRatesPage.tsx` (not `FxSettingsPage.tsx`)
- Route: `/settings/fx-rates` (not `/settings/system/fx`)

---

## Files Requiring Updates

1. ✅ `schema_and_seed_sql.sql` - Update to match actual schema
2. ✅ `seed_sql.sql` - Update to match actual schema
3. ✅ `supabase_profile_bootstrap_function.sql` - Update to use first_name/last_name
4. ✅ `folder_structure.txt` - Update with complete structure
5. ✅ `database_schema` - Update to match actual schema
6. ⚠️ `254_thrift_avenue_build_integration_plan_part_2.md` - Update implementation status
7. ✅ Other resource files as needed

---

## Migration Notes

### Customers Consolidation
- Customers were consolidated into companies
- Individual customers are companies with `company_type = 'buyer'` and a contact record
- The `customers.ts` route still exists but should be deprecated

### Profiles Name Split
- Migrated from `full_name` to `first_name`, `middle_initial`, `last_name`
- Migration script: `004_split_full_name_to_first_last.sql`
- `full_name` column still exists for backward compatibility but is deprecated

---

## Next Steps

1. Update all resource files to match actual implementation
2. Document completed features in build plan
3. Mark legacy routes (customers.ts) for deprecation
4. Update seed data to match new schema

