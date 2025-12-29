import { Profile, UserRole, CurrencyCode } from './profile';

export interface User extends Profile {
  // User extends Profile, so it has all Profile fields
  // Additional fields can be added here if needed
}

export interface UpdateUserRequest {
  first_name?: string | null;
  middle_initial?: string | null;
  last_name?: string | null;
  full_name?: string; // Deprecated, kept for backward compatibility
  role?: UserRole;
  organization_id?: string | null; // Only Super Administrator can change this
  default_warehouse_id?: string | null;
  preferred_supply_currency?: CurrencyCode;
  preferred_sales_currency?: CurrencyCode;
  preferred_reporting_currency?: CurrencyCode;
  test_mode_enabled?: boolean;
}

export interface ToggleTestModeRequest {
  test_mode_enabled: boolean;
}

