import {UserRole} from "./auth";

//Check if user has a specific role
export function hasRole(userRole: UserRole | null, requiredRole: UserRole): boolean {
  if (!userRole) {
    return false;
  }

  const roleHierarchy: Record<UserRole, number> = {
    viewer: 0,
    accountant: 1,
    warehouse_staff: 2,
    manager: 3,
    admin: 4,
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}

//Check if user is admin
export function isAdmin(userRole: UserRole | null): boolean {
  return userRole === "admin";
}

//Check if user is manager or admin
export function isManagerOrAdmin(userRole: UserRole | null): boolean {
  return hasRole(userRole, "manager");
}

//Check if user can edit prices (manager or admin)
export function canEditPrices(userRole: UserRole | null): boolean {
  return isManagerOrAdmin(userRole);
}

//Check if user can manage system settings (admin only)
export function canManageSettings(userRole: UserRole | null): boolean {
  return isAdmin(userRole);
}

//Check if user can manage users (admin only)
export function canManageUsers(userRole: UserRole | null): boolean {
  return isAdmin(userRole);
}

//Check if user can view financial data (accountant, manager, admin)
export function canViewFinancials(userRole: UserRole | null): boolean {
  return hasRole(userRole, "accountant");
}

//Check if user can create/edit sales orders (warehouse_staff, manager, admin)
export function canManageSales(userRole: UserRole | null): boolean {
  return hasRole(userRole, "warehouse_staff");
}

//Get test mode filter value based on user's test_mode_enabled
export function getTestModeFilter(testModeEnabled: boolean): boolean {
  return testModeEnabled;
}

//Helper to add is_test filter to Supabase query
export function addTestModeFilter<T>(
  query: any,
  testModeEnabled: boolean
): any {
  return query.eq("is_test", testModeEnabled);
}

