export type UserRole = 'admin' | 'manager' | 'warehouse_staff' | 'accountant' | 'viewer';

export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Profile {
  id: string;
  first_name: string | null;
  middle_initial: string | null;
  last_name: string | null;
  full_name?: string | null; // Deprecated, kept for backward compatibility
  role: UserRole;
  default_warehouse_id: string | null;
  preferred_supply_currency: CurrencyCode;
  preferred_sales_currency: CurrencyCode;
  preferred_reporting_currency: CurrencyCode;
  test_mode_enabled: boolean;
  created_by: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
}

