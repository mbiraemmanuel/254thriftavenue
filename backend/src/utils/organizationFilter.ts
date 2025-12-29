/**
 * Helper function to add organization filtering to Supabase queries
 * ALL users, including Super Administrators, can only see data from their assigned organization_id
 * Super Administrators can change their organization_id to manage other organizations
 */
export function addOrganizationFilter(
  query: any,
  userRole: string | undefined,
  userOrgId: string | null | undefined
): any {
  // ALL users (including Super Administrators) can only see their own organization's data
  if (userOrgId) {
    return query.eq('organization_id', userOrgId);
  }
  
  // If no organization_id, return query as-is (will likely fail RLS)
  return query;
}

/**
 * Get organization_id for the current user
 * Used when creating/updating records
 */
export function getUserOrganizationId(
  userRole: string | undefined,
  userOrgId: string | null | undefined
): string | null {
  // Super administrators can create records for any organization
  // but we'll use their own organization_id if available
  return userOrgId || null;
}

