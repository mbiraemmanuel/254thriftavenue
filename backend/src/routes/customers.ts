import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';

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

// DEPRECATED: This route is kept for backward compatibility
// It now redirects to companies with is_buyer=true filter
// Get all customers (now companies with is_buyer=true)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;

    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .eq('is_test', isTest)
      .eq('is_buyer', true)
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error fetching customers (companies):', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch customers',
      },
    });
  }
});

// DEPRECATED: This route is kept for backward compatibility
// It now creates a company with is_buyer=true
// Create customer (now creates a company with is_buyer=true)
router.post('/', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const { name, company_name, phone, email, address } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'name is required',
        },
      });
    }

    // Create company with is_buyer=true
    // Use company_name if provided, otherwise use name as company name
    const companyName = company_name || name;

    const { data, error } = await supabase
      .from('companies')
      .insert({
        name: companyName,
        is_buyer: true,
        phone: phone || null,
        email: email || null,
        address: address || null,
        is_active: true,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    // If company_name was different from name, create a contact
    if (company_name && company_name !== name) {
      await supabase
        .from('contacts')
        .insert({
          company_id: data.id,
          full_name: name,
          phone: phone || null,
          email: email || null,
          is_primary: true,
          is_active: true,
          is_test: isTest,
          created_by: userId,
          updated_by: userId,
        });
    }

    res.status(201).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error creating customer (company):', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create customer',
      },
    });
  }
});

export default router;

