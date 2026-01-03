import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';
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

// Get app settings for user's organization
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    // Get app settings for user's organization
    let query = supabase
      .from('app_settings')
      .select(`
        *,
        organization:organizations(id, name, code)
      `);
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.single();

    if (error) {
      // If no record exists, get organization name for default brand_name
      if (error.code === 'PGRST116') {
        let orgName = 'BaleStream';
        if (userOrgId) {
          const { data: org } = await supabase
            .from('organizations')
            .select('name')
            .eq('id', userOrgId)
            .single();
          if (org) {
            orgName = org.name;
          }
        }
        
        return res.status(200).json({
          success: true,
          data: {
            id: null,
            brand_name: orgName,
            primary_color: '#000000',
            secondary_color: '#FFFFFF',
            logo_url: null,
            default_reporting_currency: 'USD',
            default_supply_currency: 'USD',
            default_sales_currency: 'KES',
            invoice_footer_text: null,
            organization_name: orgName,
          },
        });
      }
      throw error;
    }

    // Include organization name in response
    const responseData = {
      ...data,
      organization_name: data.organization?.name || null,
    };

    res.status(200).json({
      success: true,
      data: responseData,
    });
  } catch (error: any) {
    console.error('Error fetching app settings:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch app settings',
      },
    });
  }
});

// Update app settings (admin/manager only)
router.put('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const {
      brand_name,
      primary_color,
      secondary_color,
      logo_url,
      default_reporting_currency,
      default_supply_currency,
      default_sales_currency,
      invoice_footer_text,
    } = req.body;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'User must be associated with an organization',
        },
      });
    }

    // Fetch valid currency codes from database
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
    
    // Validate currency codes against database
    if (default_reporting_currency && !validCurrencyCodes.includes(default_reporting_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `default_reporting_currency must be one of: ${validCurrencyCodes.join(', ')}`,
        },
      });
    }
    if (default_supply_currency && !validCurrencyCodes.includes(default_supply_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `default_supply_currency must be one of: ${validCurrencyCodes.join(', ')}`,
        },
      });
    }
    if (default_sales_currency && !validCurrencyCodes.includes(default_sales_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `default_sales_currency must be one of: ${validCurrencyCodes.join(', ')}`,
        },
      });
    }

    // Check if settings exist for this organization
    let settingsQuery = supabase
      .from('app_settings')
      .select('id')
      .eq('organization_id', organizationId);
    
    settingsQuery = addOrganizationFilter(settingsQuery, userRole, userOrgId);
    const { data: existing, error: fetchError } = await settingsQuery.single();

    // Get organization name for default brand_name if creating new record
    let orgName: string | null = null;
    if (fetchError && fetchError.code === 'PGRST116') {
      const { data: org } = await supabase
        .from('organizations')
        .select('name')
        .eq('id', organizationId)
        .single();
      if (org) {
        orgName = org.name;
      }
    }

    const updateData: any = {
      organization_id: organizationId,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    // Only include fields that are provided
    // If creating new record and brand_name not provided, default to organization name
    if (brand_name !== undefined) {
      updateData.brand_name = brand_name;
    } else if (fetchError && fetchError.code === 'PGRST116' && orgName) {
      updateData.brand_name = orgName;
    }
    if (primary_color !== undefined) updateData.primary_color = primary_color;
    if (secondary_color !== undefined) updateData.secondary_color = secondary_color;
    if (logo_url !== undefined) updateData.logo_url = logo_url || null;
    if (default_reporting_currency !== undefined) updateData.default_reporting_currency = default_reporting_currency;
    if (default_supply_currency !== undefined) updateData.default_supply_currency = default_supply_currency;
    if (default_sales_currency !== undefined) updateData.default_sales_currency = default_sales_currency;
    if (invoice_footer_text !== undefined) updateData.invoice_footer_text = invoice_footer_text || null;

    let result;
    if (fetchError && fetchError.code === 'PGRST116') {
      // No record exists, create one
      updateData.created_by = userId;
      const { data, error } = await supabase
        .from('app_settings')
        .insert(updateData)
        .select(`
          *,
          organization:organizations(id, name, code)
        `)
        .single();
      
      if (error) throw error;
      result = {
        ...data,
        organization_name: data.organization?.name || null,
      };
    } else {
      // Update existing record
      if (fetchError) throw fetchError;
      
      let updateQuery = supabase
        .from('app_settings')
        .update(updateData)
        .eq('id', existing.id);
      
      updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
      const { data, error } = await updateQuery
        .select(`
          *,
          organization:organizations(id, name, code)
        `)
        .single();
      
      if (error) throw error;
      result = {
        ...data,
        organization_name: data.organization?.name || null,
      };
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error updating app settings:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update app settings',
      },
    });
  }
});

export default router;

