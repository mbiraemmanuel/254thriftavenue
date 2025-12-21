import { Profile, UserRole, CurrencyCode } from './profile';

export interface User extends Profile {
  // User extends Profile, so it has all Profile fields
  // Additional fields can be added here if needed
}

export interface UpdateUserRequest {
  full_name?: string;
  role?: UserRole;
  default_warehouse_id?: string | null;
  preferred_supply_currency?: CurrencyCode;
  preferred_sales_currency?: CurrencyCode;
  preferred_reporting_currency?: CurrencyCode;
  test_mode_enabled?: boolean;
}

export interface ToggleTestModeRequest {
  test_mode_enabled: boolean;
}

