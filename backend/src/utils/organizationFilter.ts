/**
 * Helper function to add organization filtering to Supabase queries
 * Super administrators can see all organizations, regular users only their own
 */
export function addOrganizationFilter(
  query: any,
  userRole: string | undefined,
  userOrgId: string | null | undefined
): any {
  // Super administrators can see all organizations
  if (userRole === 'Super Administrator') {
    return query;
  }
  
  // Regular users can only see their own organization's data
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

