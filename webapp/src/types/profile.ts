export type UserRole = 'admin' | 'manager' | 'warehouse_staff' | 'accountant' | 'viewer';

export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Profile {
  id: string;
  full_name: string | null;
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

