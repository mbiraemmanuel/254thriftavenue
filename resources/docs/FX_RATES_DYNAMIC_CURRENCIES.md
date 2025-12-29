# FX Rates with Dynamic Currencies

## Overview
The FX rates system has been updated to work with dynamic currencies from the `public.currencies` table. USD is the base currency, and all rates are stored as USD to X (where X is any currency except USD).

## Database Structure

### `public.currencies` Table
- Stores all available currencies
- `code`: Currency code (e.g., USD, KES, CNY)
- `name`: Currency name (e.g., US Dollar, Kenyan Shilling)

### `public.daily_fx_rates` Table
- `id`: UUID primary key
- `rate_date`: Date (YYYY-MM-DD)
- `rates_jsonb`: JSONB object storing USD to X rates
  - Format: `{"KES": 150.50, "CNY": 7.25, ...}`
  - USD is NOT included in this object (it's the base currency)
- Legacy columns (`usd_to_kes`, `usd_to_cny`, `kes_to_cny`) are kept for backward compatibility

## Key Principles

1. **USD is the Base Currency**: All rates are stored as USD to X
2. **No Direct Non-USD Conversions**: We don't store rates between two non-USD currencies
3. **Dynamic Currency Support**: The system automatically works with any currencies added to the `currencies` table
4. **Conversion Logic**: 
   - USD to X: Use rate directly from `rates_jsonb`
   - X to USD: Use 1 / rate
   - X to Y (both non-USD): Convert X → USD → Y

## API Endpoints

### GET /api/currencies
Returns all available currencies (excluding USD for rate entry, but USD is available for selection)

### GET /api/fx-rates
Returns all FX rates with `rates_jsonb` populated

### POST /api/fx-rates
Create/update FX rate with dynamic rates:
```json
{
  "rate_date": "2024-01-15",
  "rates": {
    "KES": 150.50,
    "CNY": 7.25
  }
}
```

### POST /api/fx-rates/fetch-from-api
Fetches rates from external API for all currencies in the `currencies` table (excluding USD)

## Frontend

The FX Rates page (`/settings/fx-rates`) dynamically displays:
- All currencies from the `currencies` table (excluding USD)
- Input fields for each currency to enter USD to X rates
- Rates are stored in `rates_jsonb` format

## Migration

Run migration `008_make_fx_rates_dynamic.sql` to:
1. Add `rates_jsonb` column
2. Migrate existing data from old columns
3. Create index for performance

