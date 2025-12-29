import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser } from '../middleware/auth';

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

// Get all organizations (super admin only)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can view all organizations
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can view organizations',
        },
      });
    }

    const supabase = getSupabaseClient();

    console.log('Fetching organizations for Super Administrator:', req.user?.profile?.email);

    const { data: organizations, error } = await supabase
      .from('organizations')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Supabase error fetching organizations:', error);
      throw error;
    }

    // Fetch brand_name from app_settings for each organization
    const organizationsWithBrand = await Promise.all(
      (organizations || []).map(async (org: any) => {
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('brand_name')
          .eq('organization_id', org.id)
          .single();
        
        return {
          ...org,
          brand_name: appSettings?.brand_name || null,
        };
      })
    );

    console.log(`Successfully fetched ${organizationsWithBrand?.length || 0} organizations`);

    return res.json({
      success: true,
      data: organizationsWithBrand || [],
    });
  } catch (error: any) {
    console.error('Error fetching organizations:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch organizations',
      },
    });
  }
});

// Get single organization (super admin only)
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can view organizations
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can view organizations',
        },
      });
    }

    const supabase = getSupabaseClient();
    const { id } = req.params;

    const { data: organization, error } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    if (!organization) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Organization not found',
        },
      });
    }

    // Fetch brand_name from app_settings
    const { data: appSettings } = await supabase
      .from('app_settings')
      .select('brand_name')
      .eq('organization_id', id)
      .single();

    return res.json({
      success: true,
      data: {
        ...organization,
        brand_name: appSettings?.brand_name || null,
      },
    });
  } catch (error: any) {
    console.error('Error fetching organization:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch organization',
      },
    });
  }
});

// Create organization (super admin only)
router.post('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can create organizations
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can create organizations',
        },
      });
    }

    const supabase = getSupabaseClient();
    const { name, code, is_active = true, brand_name } = req.body;

    // Validation
    if (!name || !code) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Name and code are required',
        },
      });
    }

    // Check if code already exists
    const { data: existingOrg, error: checkError } = await supabase
      .from('organizations')
      .select('id')
      .eq('code', code)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      // PGRST116 is "not found" which is what we want
      throw checkError;
    }

    if (existingOrg) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Organization code already exists',
        },
      });
    }

    const { data: organization, error } = await supabase
      .from('organizations')
      .insert({
        name,
        code,
        is_active,
        created_by: req.user?.id || null,
        updated_by: req.user?.id || null,
      })
      .select()
      .single();

    if (error) throw error;

    // Create app_settings record with brand_name (defaults to organization name if not provided)
    const brandNameToUse = brand_name || name;
    const { error: appSettingsError } = await supabase
      .from('app_settings')
      .insert({
        organization_id: organization.id,
        brand_name: brandNameToUse,
        primary_color: '#000000',
        secondary_color: '#FFFFFF',
        default_reporting_currency: 'USD',
        default_supply_currency: 'USD',
        default_sales_currency: 'KES',
        created_by: req.user?.id || null,
        updated_by: req.user?.id || null,
      });

    if (appSettingsError) {
      console.error('Error creating app_settings:', appSettingsError);
      // Don't fail the organization creation if app_settings creation fails
      // but log the error
    }

    return res.status(201).json({
      success: true,
      data: {
        ...organization,
        brand_name: brandNameToUse,
      },
      message: 'Organization created successfully',
    });
  } catch (error: any) {
    console.error('Error creating organization:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create organization',
      },
    });
  }
});

// Update organization (super admin only)
router.patch('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can update organizations
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can update organizations',
        },
      });
    }

    const supabase = getSupabaseClient();
    const { id } = req.params;
    const { name, code, is_active, brand_name } = req.body;

    // Build update object
    const updateData: any = {
      updated_by: req.user?.id || null,
      updated_at: new Date().toISOString(),
    };

    if (name !== undefined) updateData.name = name;
    if (code !== undefined) updateData.code = code;
    if (is_active !== undefined) updateData.is_active = is_active;

    // If code is being changed, check if new code already exists
    if (code !== undefined) {
      const { data: existingOrg, error: checkError } = await supabase
        .from('organizations')
        .select('id')
        .eq('code', code)
        .neq('id', id)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingOrg) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'Organization code already exists',
          },
        });
      }
    }

    const { data: organization, error } = await supabase
      .from('organizations')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (!organization) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Organization not found',
        },
      });
    }

    // Update app_settings brand_name if provided
    let finalBrandName = null;
    if (brand_name !== undefined) {
      // Check if app_settings exists for this organization
      const { data: existingSettings } = await supabase
        .from('app_settings')
        .select('id')
        .eq('organization_id', id)
        .single();

      const brandNameToUse = brand_name || organization.name;
      
      if (existingSettings) {
        // Update existing app_settings
        const { error: appSettingsError } = await supabase
          .from('app_settings')
          .update({
            brand_name: brandNameToUse,
            updated_by: req.user?.id || null,
            updated_at: new Date().toISOString(),
          })
          .eq('organization_id', id);

        if (appSettingsError) {
          console.error('Error updating app_settings:', appSettingsError);
        } else {
          finalBrandName = brandNameToUse;
        }
      } else {
        // Create app_settings if it doesn't exist
        const { error: appSettingsError } = await supabase
          .from('app_settings')
          .insert({
            organization_id: id,
            brand_name: brandNameToUse,
            primary_color: '#000000',
            secondary_color: '#FFFFFF',
            default_reporting_currency: 'USD',
            default_supply_currency: 'USD',
            default_sales_currency: 'KES',
            created_by: req.user?.id || null,
            updated_by: req.user?.id || null,
          });

        if (appSettingsError) {
          console.error('Error creating app_settings:', appSettingsError);
        } else {
          finalBrandName = brandNameToUse;
        }
      }
    } else {
      // If brand_name not provided, fetch current value
      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('brand_name')
        .eq('organization_id', id)
        .single();
      
      finalBrandName = appSettings?.brand_name || null;
    }

    return res.json({
      success: true,
      data: {
        ...organization,
        brand_name: finalBrandName,
      },
      message: 'Organization updated successfully',
    });
  } catch (error: any) {
    console.error('Error updating organization:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update organization',
      },
    });
  }
});

// Delete organization (super admin only)
router.delete('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can delete organizations
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can delete organizations',
        },
      });
    }

    const supabase = getSupabaseClient();
    const { id } = req.params;

    // Check if organization has users
    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select('id')
      .eq('organization_id', id)
      .limit(1);

    if (usersError) throw usersError;

    if (users && users.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Cannot delete organization with existing users. Please reassign users first.',
        },
      });
    }

    const { error } = await supabase
      .from('organizations')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return res.json({
      success: true,
      message: 'Organization deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting organization:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to delete organization',
      },
    });
  }
});

// Get users for an organization (super admin only)
router.get('/:id/users', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only super administrators can view organization users
    if (req.user?.profile?.role !== 'Super Administrator') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only super administrators can view organization users',
        },
      });
    }

    const supabase = getSupabaseClient();
    const { id } = req.params;

    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('organization_id', id)
      .order('last_name', { ascending: true, nullsFirst: false })
      .order('first_name', { ascending: true, nullsFirst: false });

    if (error) throw error;

    // Try to fetch emails from auth.users
    let profilesWithEmail = (profiles || []).map((profile: any) => ({
      ...profile,
      email: null,
    }));

    try {
      if (supabase.auth.admin && typeof supabase.auth.admin.getUserById === 'function') {
        profilesWithEmail = await Promise.allSettled(
          profiles.map(async (profile: any) => {
            try {
              const { data: authUser } = await supabase.auth.admin.getUserById(profile.id);
              return {
                ...profile,
                email: authUser?.user?.email || null,
              };
            } catch {
              return { ...profile, email: null };
            }
          })
        ).then(results =>
          results.map(result => (result.status === 'fulfilled' ? result.value : result.reason))
        );
      }
    } catch (emailError) {
      console.warn('Could not fetch emails for users:', emailError);
    }

    return res.json({
      success: true,
      data: profilesWithEmail || [],
    });
  } catch (error: any) {
    console.error('Error fetching organization users:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch organization users',
      },
    });
  }
});

export default router;

