import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateToken, authenticateUser } from '../middleware/auth';

// Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

// Get Supabase client helper
const getSupabaseClient = () => {
  let supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  supabaseUrl = supabaseUrl.replace(/\/+$/, ''); // Remove all trailing slashes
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

/**
 * POST /api/auth/bootstrap
 * Ensures a profiles record exists for the authenticated user
 * Called after first login to create profile if it doesn't exist
 * Uses authenticateToken (not authenticateUser) because profile might not exist yet
 */
router.post('/bootstrap', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const supabase = getSupabaseClient();

    // Check if profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      // PGRST116 is "not found" - that's okay, we'll create one
      throw checkError;
    }

    if (existingProfile) {
      // Profile already exists, return it
      const { data: profile, error: fetchError } = await supabase
        .from('profiles')
        .select(`
          *,
          organization:organizations(id, name, code, is_active)
        `)
        .eq('id', userId)
        .single();

      if (fetchError) throw fetchError;

      // Check if organization is inactive and user is not Administrator or Super Administrator
      if (profile.organization && !profile.organization.is_active) {
        const userRole = profile.role;
        if (userRole !== 'Administrator' && userRole !== 'Super Administrator') {
          return res.status(403).json({
            success: false,
            error: {
              message: 'Cannot log into inactive organization. Only Administrators and Super Administrators can access inactive organizations.',
            },
          });
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Profile already exists',
        profile,
      });
    }

    // Get user's organization_id (if available from profile or metadata)
    let userOrgId: string | null = null;
    
    // Try to get organization_id from existing profile or user metadata
    const { data: existingProfileCheck } = await supabase
      .from('profiles')
      .select('organization_id')
      .eq('id', userId)
      .single();
    
    if (existingProfileCheck?.organization_id) {
      userOrgId = existingProfileCheck.organization_id;
    }

    // If no organization found, get the first active organization as default
    if (!userOrgId) {
      const { data: defaultOrg } = await supabase
        .from('organizations')
        .select('id')
        .eq('is_active', true)
        .limit(1)
        .single();
      
      if (defaultOrg) {
        userOrgId = defaultOrg.id;
      }
    }

    // Get currency preferences from app_settings for user's organization
    let supplyCurrency = 'USD';
    let salesCurrency = 'KES';
    let reportingCurrency = 'USD';

    if (userOrgId) {
      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('default_supply_currency, default_sales_currency, default_reporting_currency')
        .eq('organization_id', userOrgId)
        .single();

      if (appSettings) {
        supplyCurrency = appSettings.default_supply_currency || 'USD';
        salesCurrency = appSettings.default_sales_currency || 'KES';
        reportingCurrency = appSettings.default_reporting_currency || 'USD';
      }
    }

    // Create new profile with default values, inheriting currencies from app_settings
    const emailPrefix = req.user!.email?.split('@')[0] || 'User';
    const { data: newProfile, error: createError } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        first_name: emailPrefix,
        middle_initial: null,
        last_name: null,
        full_name: emailPrefix, // Deprecated, kept for backward compatibility
        role: 'Viewer', // Default role
        test_mode_enabled: false,
        preferred_supply_currency: supplyCurrency,
        preferred_sales_currency: salesCurrency,
        preferred_reporting_currency: reportingCurrency,
        organization_id: userOrgId,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (createError) {
      throw createError;
    }

    res.status(201).json({
      success: true,
      message: 'Profile created successfully',
      profile: newProfile,
    });
  } catch (error: any) {
    console.error('Profile bootstrap error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to bootstrap profile',
      },
    });
  }
});

/**
 * GET /api/auth/profile
 * Get the current user's profile
 */
router.get('/profile', authenticateUser, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const supabase = getSupabaseClient();

    const { data: profile, error } = await supabase
      .from('profiles')
      .select(`
        *,
        organization:organizations(id, name, code, is_active)
      `)
      .eq('id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // Profile doesn't exist, return 404
        return res.status(404).json({
          success: false,
          error: {
            message: 'Profile not found. Please run bootstrap first.',
          },
        });
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch profile',
      },
    });
  }
});

export default router;

