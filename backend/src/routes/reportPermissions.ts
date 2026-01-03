import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles } from '../middleware/auth';
import { addOrganizationFilter, getUserOrganizationId } from '../utils/organizationFilter';

// Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

// Get Supabase client helper
const getSupabaseClient = () => {
  let supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  supabaseUrl = supabaseUrl.replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration missing');
  }
  
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

const router = Router();

// Available reports (for matrix display)
const AVAILABLE_REPORTS = [
  { code: 'stock', name: 'Stock Report' },
  { code: 'sales', name: 'Sales Report' },
  { code: 'container_profit', name: 'Container Profit Report' },
];

// Available roles
const AVAILABLE_ROLES = [
  'Administrator',
  'Manager',
  'Warehouse Staff',
  'Accountant',
  'Viewer',
  'Super Administrator',
] as const;

/**
 * GET /api/report-permissions
 * Get all report permissions for the current user's organization
 */
router.get('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    if (!userOrgId) {
      return res.status(400).json({
        success: false,
        error: { message: 'User organization not found' },
      });
    }

    // Get all permissions for this organization
    let query = supabase
      .from('report_permissions')
      .select('*')
      .eq('organization_id', userOrgId)
      .order('report_code', { ascending: true })
      .order('role', { ascending: true });

    const { data: permissions, error } = await query;

    if (error) throw error;

    // Build matrix structure
    const matrix: Record<string, Record<string, boolean>> = {};
    
    // Initialize matrix with all false
    AVAILABLE_REPORTS.forEach(report => {
      matrix[report.code] = {};
      AVAILABLE_ROLES.forEach(role => {
        matrix[report.code][role] = false;
      });
    });

    // Fill in actual permissions
    (permissions || []).forEach((perm: any) => {
      if (matrix[perm.report_code] && matrix[perm.report_code][perm.role] !== undefined) {
        matrix[perm.report_code][perm.role] = perm.can_access;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        reports: AVAILABLE_REPORTS,
        roles: AVAILABLE_ROLES,
        matrix,
      },
    });
  } catch (error: any) {
    console.error('Error fetching report permissions:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch report permissions',
      },
    });
  }
});

/**
 * PUT /api/report-permissions
 * Update report permissions (bulk update)
 */
router.put('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const userId = req.user?.id;
    const { matrix } = req.body;

    if (!userOrgId) {
      return res.status(400).json({
        success: false,
        error: { message: 'User organization not found' },
      });
    }

    if (!matrix || typeof matrix !== 'object') {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid matrix data' },
      });
    }

    // Validate matrix structure
    for (const reportCode of AVAILABLE_REPORTS.map(r => r.code)) {
      if (!matrix[reportCode] || typeof matrix[reportCode] !== 'object') {
        return res.status(400).json({
          success: false,
          error: { message: `Invalid matrix structure for report: ${reportCode}` },
        });
      }
      for (const role of AVAILABLE_ROLES) {
        if (typeof matrix[reportCode][role] !== 'boolean') {
          return res.status(400).json({
            success: false,
            error: { message: `Invalid permission value for ${reportCode}/${role}` },
          });
        }
      }
    }

    // Delete all existing permissions for this organization
    const { error: deleteError } = await supabase
      .from('report_permissions')
      .delete()
      .eq('organization_id', userOrgId);

    if (deleteError) throw deleteError;

    // Insert new permissions
    const permissionsToInsert: any[] = [];
    for (const reportCode of AVAILABLE_REPORTS.map(r => r.code)) {
      for (const role of AVAILABLE_ROLES) {
        // Super Administrators and Administrators always have access (don't store)
        if (role === 'Super Administrator' || role === 'Administrator') {
          continue;
        }
        
        if (matrix[reportCode][role] === true) {
          permissionsToInsert.push({
            organization_id: userOrgId,
            report_code: reportCode,
            role: role,
            can_access: true,
            created_by: userId,
            updated_by: userId,
          });
        }
      }
    }

    if (permissionsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from('report_permissions')
        .insert(permissionsToInsert);

      if (insertError) throw insertError;
    }

    res.status(200).json({
      success: true,
      message: 'Report permissions updated successfully',
    });
  } catch (error: any) {
    console.error('Error updating report permissions:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update report permissions',
      },
    });
  }
});

/**
 * GET /api/report-permissions/check/:reportCode
 * Check if current user can access a specific report
 */
router.get('/check/:reportCode', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { reportCode } = req.params;

    if (!userOrgId) {
      return res.status(400).json({
        success: false,
        error: { message: 'User organization not found' },
      });
    }

    // Super Administrators and Administrators always have access
    if (userRole === 'Super Administrator' || userRole === 'Administrator') {
      return res.status(200).json({
        success: true,
        data: { canAccess: true },
      });
    }

    // Check permission
    const { data: permission, error } = await supabase
      .from('report_permissions')
      .select('can_access')
      .eq('organization_id', userOrgId)
      .eq('report_code', reportCode)
      .eq('role', userRole)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      throw error;
    }

    const canAccess = permission?.can_access || false;

    res.status(200).json({
      success: true,
      data: { canAccess },
    });
  } catch (error: any) {
    console.error('Error checking report permission:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to check report permission',
      },
    });
  }
});

export default router;

