import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';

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

// Get all users with profiles (admin only, filtered by organization)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only administrators and super administrators can view users
    // Check both req.user.role (set by middleware) and req.user.profile.role for compatibility
    const userRole = req.user?.role || req.user?.profile?.role;
    const allowedRoles = ['Administrator', 'Super Administrator']; // Updated enum values
    
    console.log('Users route - User role check:', {
      'req.user.role': req.user?.role,
      'req.user.profile.role': req.user?.profile?.role,
      'userRole (resolved)': userRole,
      'allowedRoles': allowedRoles,
      'isAllowed': userRole && allowedRoles.includes(userRole),
      'userRole type': typeof userRole,
      'userRole === Super Administrator': userRole === 'Super Administrator',
      'userRole === super_admin': userRole === 'super_admin',
    });
    
    // Check if user has Administrator or Super Administrator role
    const isAdmin = userRole === 'Administrator';
    const isSuperAdmin = userRole === 'Super Administrator';
    
    if (!userRole || (!isAdmin && !isSuperAdmin)) {
      console.error('Access denied - userRole:', userRole, 'isAdmin:', isAdmin, 'isSuperAdmin:', isSuperAdmin);
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only administrators and super administrators can view users',
          details: `Your role: ${userRole}, Required: Administrator or Super Administrator`,
        },
      });
    }

    console.log('Access granted - Fetching users for role:', userRole, 'organization_id:', req.user?.profile?.organization_id);
    const supabase = getSupabaseClient();
    const userOrgId = req.user?.profile?.organization_id;

    // Build query - ALL users (including Super Administrators) see only their assigned organization
    let query = supabase
      .from('profiles')
      .select(`
        *,
        organization:organizations(id, name, code)
      `);

    // Filter by organization - ALL users see only their assigned organization_id
    if (userOrgId) {
      query = query.eq('organization_id', userOrgId);
    }

    // Get all profiles
    // Try ordering by last_name/first_name first, fallback to full_name if columns don't exist
    let profiles: any[] = [];
    let error: any = null;
    
    // First try with new columns (first_name, last_name)
    const { data: profilesNew, error: errorNew } = await query
      .order('last_name', { ascending: true, nullsFirst: false })
      .order('first_name', { ascending: true, nullsFirst: false });
    
    if (errorNew) {
      // If that fails, try with full_name (backward compatibility)
      console.warn('Ordering by first_name/last_name failed, trying full_name:', errorNew);
      
      // Rebuild query for fallback
      let fallbackQuery = supabase
        .from('profiles')
        .select(`
          *,
          organization:organizations(id, name, code)
        `);
      
      if (userOrgId) {
        fallbackQuery = fallbackQuery.eq('organization_id', userOrgId);
      }
      
      const { data: profilesOld, error: errorOld } = await fallbackQuery
        .order('full_name', { ascending: true, nullsFirst: false });
      
      if (errorOld) {
        // If that also fails, just get profiles without ordering
        console.warn('Ordering by full_name also failed, getting profiles without order:', errorOld);
        let noOrderQuery = supabase
          .from('profiles')
          .select(`
            *,
            organization:organizations(id, name, code)
          `);
        
        if (userOrgId) {
          noOrderQuery = noOrderQuery.eq('organization_id', userOrgId);
        }
        
        const { data: profilesNoOrder, error: errorNoOrder } = await noOrderQuery;
        
        if (errorNoOrder) {
          error = errorNoOrder;
        } else {
          profiles = profilesNoOrder || [];
        }
      } else {
        profiles = profilesOld || [];
      }
    } else {
      profiles = profilesNew || [];
    }

    if (error) throw error;

    // Try to fetch emails from auth.users for each profile using admin API
    // If this fails entirely, just return profiles without emails
    let finalProfiles = (profiles || []).map((profile: any) => ({
      ...profile,
      email: null, // Default to null, will try to fetch below
    }));
    
    // Try to fetch emails, but don't fail if it doesn't work
    try {
      // Check if admin API is available
      if (supabase.auth.admin && typeof supabase.auth.admin.getUserById === 'function') {
        const profilesWithEmail = await Promise.allSettled(
          profiles.map(async (profile: any) => {
            try {
              // Use admin API to get user email
              const { data: authUser, error: userError } = await supabase.auth.admin.getUserById(profile.id);
              if (userError) {
                console.error(`Error fetching email for user ${profile.id}:`, userError);
                return {
                  ...profile,
                  email: null,
                };
              }
              return {
                ...profile,
                email: authUser?.user?.email || null,
              };
            } catch (err: any) {
              console.error(`Error fetching email for user ${profile.id}:`, err);
              // Return profile with null email if fetch fails
              return {
                ...profile,
                email: null,
              };
            }
          })
        );

        // Extract successful results
        finalProfiles = profilesWithEmail.map((result: any, index: number) => {
          if (result.status === 'fulfilled') {
            return result.value;
          } else {
            // If Promise.allSettled item failed, return the original profile with null email
            console.error(`Profile processing failed for index ${index}:`, result.reason);
            return {
              ...profiles[index],
              email: null,
            };
          }
        });
      } else {
        console.warn('Supabase admin API not available, returning profiles without emails');
      }
    } catch (emailFetchError: any) {
      // If email fetching fails completely, just return profiles without emails
      console.error('Failed to fetch emails for users, returning profiles without emails:', emailFetchError);
      // finalProfiles already has email: null, so we're good
    }

    res.status(200).json({
      success: true,
      data: finalProfiles,
    });
  } catch (error: any) {
    console.error('Error fetching users:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      stack: error.stack,
    });
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch users',
        details: process.env.NODE_ENV === 'development' ? error.details : undefined,
      },
    });
  }
});

// Update current user's own profile (self-service)
// IMPORTANT: This route must be defined BEFORE /:id to avoid "me" being treated as a UUID
router.patch('/me', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const updateData = req.body;

    // Users can only update these fields on their own profile
    const allowedFields = [
      'first_name',
      'middle_initial',
      'last_name',
      'full_name', // Deprecated, kept for backward compatibility
      'default_warehouse_id',
      'preferred_supply_currency',
      'preferred_sales_currency',
      'preferred_reporting_currency',
    ];

    // Super Administrators can also update their own organization_id
    const userRole = req.user?.profile?.role;
    if (userRole === 'Super Administrator' && updateData.organization_id !== undefined) {
      allowedFields.push('organization_id');
      
      // Validate that the organization exists
      if (updateData.organization_id) {
        const { data: org, error: orgError } = await supabase
          .from('organizations')
          .select('id')
          .eq('id', updateData.organization_id)
          .single();
        
        if (orgError || !org) {
          return res.status(400).json({
            success: false,
            error: {
              message: 'Invalid organization_id',
            },
          });
        }
      }
    }

    // Filter to only allowed fields
    const filteredData: any = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }

    // Validate currency codes if provided - fetch from database
    if (filteredData.preferred_supply_currency || filteredData.preferred_sales_currency || filteredData.preferred_reporting_currency) {
      const { data: currencies, error: currenciesError } = await supabase
        .from('currencies')
        .select('code')
        .order('code', { ascending: true });

      if (currenciesError) {
        console.error('Error fetching currencies for validation:', currenciesError);
        return res.status(500).json({
          success: false,
          error: {
            message: 'Failed to validate currency codes',
          },
        });
      }

      const validCurrencyCodes = (currencies || []).map((c: any) => c.code);

      if (filteredData.preferred_supply_currency && !validCurrencyCodes.includes(filteredData.preferred_supply_currency)) {
        return res.status(400).json({
          success: false,
          error: {
            message: `preferred_supply_currency must be one of: ${validCurrencyCodes.join(', ')}`,
          },
        });
      }
      if (filteredData.preferred_sales_currency && !validCurrencyCodes.includes(filteredData.preferred_sales_currency)) {
        return res.status(400).json({
          success: false,
          error: {
            message: `preferred_sales_currency must be one of: ${validCurrencyCodes.join(', ')}`,
          },
        });
      }
      if (filteredData.preferred_reporting_currency && !validCurrencyCodes.includes(filteredData.preferred_reporting_currency)) {
        return res.status(400).json({
          success: false,
          error: {
            message: `preferred_reporting_currency must be one of: ${validCurrencyCodes.join(', ')}`,
          },
        });
      }
    }

    // Add update metadata
    filteredData.updated_by = userId;
    filteredData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .update(filteredData)
      .eq('id', userId)
      .select(`
        *,
        organization:organizations(id, name, code, is_active)
      `)
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating user profile:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update user profile',
      },
    });
  }
});

// Update user profile (admin only, super admin can change organization)
// IMPORTANT: This route must be defined AFTER /me to avoid "me" being treated as a UUID
router.patch('/:id', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const userRole = req.user?.profile?.role;
    // Only administrators and super administrators can update user profiles
    if (userRole !== 'Administrator' && userRole !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only administrators and super administrators can update user profiles',
        },
      });
    }

    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id } = req.params;
    const updateData = req.body;
    const userOrgId = req.user?.profile?.organization_id;

    // Validate that id is a valid UUID (not "me")
    if (id === 'me') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Use /api/users/me endpoint to update your own profile',
        },
      });
    }

    // Check if user is trying to update a user from a different organization
    // (unless they're a super admin)
    if (userRole !== 'Super Administrator') {
      const { data: targetUser, error: targetError } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', id)
        .single();

      if (targetError) throw targetError;

      if (targetUser?.organization_id !== userOrgId) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'You can only update users from your own organization',
          },
        });
      }
    }

    // Allowed fields for update
    const allowedFields = [
      'first_name',
      'middle_initial',
      'last_name',
      'full_name', // Deprecated, kept for backward compatibility
      'role',
      'default_warehouse_id',
      'preferred_supply_currency',
      'preferred_sales_currency',
      'preferred_reporting_currency',
      'test_mode_enabled',
    ];

    // Only super administrators can change organization_id
    if (userRole === 'Super Administrator' && updateData.organization_id !== undefined) {
      allowedFields.push('organization_id');
      
      // Validate organization exists
      if (updateData.organization_id) {
        const { data: org, error: orgError } = await supabase
          .from('organizations')
          .select('id')
          .eq('id', updateData.organization_id)
          .single();

        if (orgError || !org) {
          return res.status(400).json({
            success: false,
            error: {
              message: 'Invalid organization ID',
            },
          });
        }
      }
    }

    // Admins cannot change organization_id
    if (userRole === 'Administrator' && updateData.organization_id !== undefined) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Admins cannot change user organization',
        },
      });
    }

    // Role change validation
    if (updateData.role !== undefined) {
      const newRole = updateData.role;
      const currentUserIsAdmin = userRole === 'Administrator';
      const currentUserIsSuperAdmin = userRole === 'Super Administrator';
      const isChangingToSuperAdmin = newRole === 'Super Administrator';
      const isChangingSelf = id === userId;
      
      // Get current role of target user
      const { data: targetUserProfile, error: targetProfileError } = await supabase
        .from('profiles')
        .select('role, organization_id')
        .eq('id', id)
        .single();
      
      if (targetProfileError) throw targetProfileError;
      const targetUserCurrentRole = targetUserProfile?.role;
      
      // Admins cannot elevate anyone (including themselves) to Super Administrator
      if (currentUserIsAdmin && isChangingToSuperAdmin) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'Admins cannot elevate users to Super Administrator role',
          },
        });
      }
      
      // Super admins can change roles, but we'll require confirmation on frontend for Super Administrator elevation
      // (Backend allows it, frontend will show confirmation)
    }

    // Filter to only allowed fields
    const filteredData: any = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }

    // Add update metadata
    filteredData.updated_by = userId;
    filteredData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .update(filteredData)
      .eq('id', id)
      .select(`
        *,
        organization:organizations(id, name, code)
      `)
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating user profile:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update user profile',
      },
    });
  }
});

// Toggle test mode for a user (admin and super admin only)
router.patch('/:id/test-mode', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    // Only admins and super admins can toggle test mode
    const userRole = req.user?.profile?.role;
    if (userRole !== 'Administrator' && userRole !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only administrators and super administrators can toggle test mode',
        },
      });
    }

    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id } = req.params;
    const { test_mode_enabled } = req.body;

    // Validate that id is a valid UUID (not "me")
    if (id === 'me') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid user ID',
        },
      });
    }

    if (typeof test_mode_enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'test_mode_enabled must be a boolean',
        },
      });
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        test_mode_enabled,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
      message: `Test mode ${test_mode_enabled ? 'enabled' : 'disabled'} for user`,
    });
  } catch (error: any) {
    console.error('Error toggling test mode:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to toggle test mode',
      },
    });
  }
});

export default router;

