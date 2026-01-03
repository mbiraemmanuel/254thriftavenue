import { CurrencyCode } from './currency';

// Re-export CurrencyCode for backward compatibility
export type { CurrencyCode };

export type UserRole = 'Administrator' | 'Manager' | 'Warehouse Staff' | 'Accountant' | 'Viewer' | 'Super Administrator';

export interface Profile {
  id: string;
  first_name: string | null;
  middle_initial: string | null;
  last_name: string | null;
  full_name?: string | null; // Deprecated, kept for backward compatibility
  role: UserRole;
  organization_id: string | null;
  organization?: {
    id: string;
    name: string;
    code: string;
    is_active?: boolean;
  } | null;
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

