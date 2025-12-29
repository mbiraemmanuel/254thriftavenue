import { CurrencyCode } from './currency';

// Re-export CurrencyCode for backward compatibility
export type { CurrencyCode };

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'KES', label: 'KES' },
  { value: 'CNY', label: 'CNY' },
];

export interface DailyFXRate {
  rate_date: string; // ISO date string (YYYY-MM-DD)
  rates: { [currencyCode: string]: number }; // { "USD": 1.0, "KES": 150.50, "CNY": 7.25, ... }
  created_at?: string;
  updated_at?: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface CreateFXRateRequest {
  rate_date: string; // ISO date string (YYYY-MM-DD)
  rates: { [currencyCode: string]: number | null }; // Dynamic rates: { "KES": 150.50, "CNY": 7.25, ... } (USD not included, added automatically)
}

