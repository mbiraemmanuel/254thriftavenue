import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { addOrganizationFilter, getUserOrganizationId } from '../utils/organizationFilter';

//Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

//Get Supabase client helper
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

//Get all companies (with filters)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { is_active, is_buyer, is_supplier, is_vendor, is_logistics, is_internal } = req.query;

    let query = supabase
      .from('companies')
      .select('*')
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);

    // Boolean flag filters
    if (is_buyer !== undefined) {
      query = query.eq('is_buyer', is_buyer === 'true');
    }
    if (is_supplier !== undefined) {
      query = query.eq('is_supplier', is_supplier === 'true');
    }
    if (is_vendor !== undefined) {
      query = query.eq('is_vendor', is_vendor === 'true');
    }
    if (is_logistics !== undefined) {
      query = query.eq('is_logistics', is_logistics === 'true');
    }
    if (is_internal !== undefined) {
      query = query.eq('is_internal', is_internal === 'true');
    }

    if (is_active !== undefined) {
      query = query.eq('is_active', is_active === 'true');
    }

    query = query.order('name', { ascending: true });

    const { data, error } = await query;

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching companies:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch companies',
    });
  }
});

//Get company by ID with contacts
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Get company
    let companyQuery = supabase
      .from('companies')
      .select('*')
      .eq('id', id)
      .eq('is_test', isTest);
    
    companyQuery = addOrganizationFilter(companyQuery, userRole, userOrgId);
    const { data: company, error: companyError } = await companyQuery.single();

    if (companyError) throw companyError;
    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found',
      });
    }

    //Get contacts
    let contactsQuery = supabase
      .from('contacts')
      .select('*')
      .eq('company_id', id)
      .eq('is_test', isTest);
    
    contactsQuery = addOrganizationFilter(contactsQuery, userRole, userOrgId);
    const { data: contacts, error: contactsError } = await contactsQuery
      .order('is_primary', { ascending: false })
      .order('full_name', { ascending: true });

    if (contactsError) throw contactsError;

    res.status(200).json({
      success: true,
      data: {
        ...company,
        contacts: contacts || [],
      },
    });
  } catch (error: any) {
    console.error('Error fetching company:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch company',
    });
  }
});

//Create company
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    const {
      name,
      is_supplier = false,
      is_buyer = false,
      is_vendor = false,
      is_logistics = false,
      is_internal = false,
      phone,
      email,
      whatsapp,
      website,
      address,
      city,
      country,
      default_currency,
      is_active = true,
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Name is required',
      });
    }

    // Generate display number
    const { data: displayNumberData, error: displayNumberError } = await supabase
      .rpc('generate_display_number', {
        entity_type_param: 'COMP',
        organization_id_param: organizationId,
        is_test_param: isTest,
        sku_code_param: null,
      });

    if (displayNumberError || !displayNumberData) {
      return res.status(500).json({
        success: false,
        error: `Failed to generate display number: ${displayNumberError?.message || 'Unknown error'}`,
      });
    }

    const { data: company, error } = await supabase
      .from('companies')
      .insert({
        display_number: displayNumberData,
        name,
        is_supplier,
        is_buyer,
        is_vendor,
        is_logistics,
        is_internal,
        phone,
        email,
        whatsapp,
        website,
        address,
        city,
        country,
        default_currency,
        is_active,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data: company,
    });
  } catch (error: any) {
    console.error('Error creating company:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create company',
    });
  }
});

//Update company
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if company exists and belongs to user's organization
    let companyCheckQuery = supabase
      .from('companies')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    companyCheckQuery = addOrganizationFilter(companyCheckQuery, userRole, userOrgId);
    const { data: existingCompany, error: fetchError } = await companyCheckQuery.single();

    if (fetchError || !existingCompany) {
      return res.status(404).json({
        success: false,
        error: 'Company not found',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    //Only update provided fields
    if (req.body.name !== undefined) updateData.name = req.body.name;
    if (req.body.is_supplier !== undefined) updateData.is_supplier = req.body.is_supplier;
    if (req.body.is_buyer !== undefined) updateData.is_buyer = req.body.is_buyer;
    if (req.body.is_vendor !== undefined) updateData.is_vendor = req.body.is_vendor;
    if (req.body.is_logistics !== undefined) updateData.is_logistics = req.body.is_logistics;
    if (req.body.is_internal !== undefined) updateData.is_internal = req.body.is_internal;
    if (req.body.phone !== undefined) updateData.phone = req.body.phone;
    if (req.body.email !== undefined) updateData.email = req.body.email;
    if (req.body.whatsapp !== undefined) updateData.whatsapp = req.body.whatsapp;
    if (req.body.website !== undefined) updateData.website = req.body.website;
    if (req.body.address !== undefined) updateData.address = req.body.address;
    if (req.body.city !== undefined) updateData.city = req.body.city;
    if (req.body.country !== undefined) updateData.country = req.body.country;
    if (req.body.default_currency !== undefined) updateData.default_currency = req.body.default_currency;
    if (req.body.is_active !== undefined) updateData.is_active = req.body.is_active;

    let updateQuery = supabase
      .from('companies')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: company, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: company,
    });
  } catch (error: any) {
    console.error('Error updating company:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update company',
    });
  }
});

//Delete company
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if company exists and belongs to user's organization
    let companyCheckQuery = supabase
      .from('companies')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    companyCheckQuery = addOrganizationFilter(companyCheckQuery, userRole, userOrgId);
    const { data: existingCompany, error: fetchError } = await companyCheckQuery.single();

    if (fetchError || !existingCompany) {
      return res.status(404).json({
        success: false,
        error: 'Company not found',
      });
    }

    let deleteQuery = supabase
      .from('companies')
      .delete()
      .eq('id', id);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Company deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting company:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete company',
    });
  }
});

//Get contacts for a company
router.get('/:id/contacts', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    let contactsQuery = supabase
      .from('contacts')
      .select('*')
      .eq('company_id', id)
      .eq('is_test', isTest);
    
    contactsQuery = addOrganizationFilter(contactsQuery, userRole, userOrgId);
    const { data: contacts, error } = await contactsQuery
      .order('is_primary', { ascending: false })
      .order('full_name', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: contacts || [],
    });
  } catch (error: any) {
    console.error('Error fetching contacts:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch contacts',
    });
  }
});

//Add contact to company
router.post('/:id/contacts', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { id: companyId } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    // Verify company belongs to user's organization
    let companyCheckQuery = supabase
      .from('companies')
      .select('id')
      .eq('id', companyId)
      .eq('is_test', isTest);
    
    companyCheckQuery = addOrganizationFilter(companyCheckQuery, userRole, userOrgId);
    const { data: company, error: companyError } = await companyCheckQuery.single();

    if (companyError || !company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found',
      });
    }

    const {
      full_name,
      role_title,
      phone,
      whatsapp,
      email,
      is_primary = false,
      is_active = true,
    } = req.body;

    if (!full_name) {
      return res.status(400).json({
        success: false,
        error: 'Full name is required',
      });
    }

    //If setting as primary, unset other primary contacts
    if (is_primary) {
      let unsetPrimaryQuery = supabase
        .from('contacts')
        .update({ is_primary: false })
        .eq('company_id', companyId)
        .eq('is_test', isTest);
      
      unsetPrimaryQuery = addOrganizationFilter(unsetPrimaryQuery, userRole, userOrgId);
      await unsetPrimaryQuery;
    }

    const { data: contact, error } = await supabase
      .from('contacts')
      .insert({
        company_id: companyId,
        full_name,
        role_title,
        phone,
        whatsapp,
        email,
        is_primary,
        is_active,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('Error creating contact:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create contact',
    });
  }
});

//Update contact
router.patch('/:id/contacts/:contactId', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: companyId, contactId } = req.params;

    //Check if contact exists and belongs to user's organization
    let contactCheckQuery = supabase
      .from('contacts')
      .select('id, company_id')
      .eq('id', contactId)
      .eq('company_id', companyId)
      .eq('is_test', isTest);
    
    contactCheckQuery = addOrganizationFilter(contactCheckQuery, userRole, userOrgId);
    const { data: existingContact, error: fetchError } = await contactCheckQuery.single();

    if (fetchError || !existingContact) {
      return res.status(404).json({
        success: false,
        error: 'Contact not found',
      });
    }

    //If setting as primary, unset other primary contacts
    if (req.body.is_primary === true) {
      let unsetPrimaryQuery = supabase
        .from('contacts')
        .update({ is_primary: false })
        .eq('company_id', companyId)
        .eq('is_test', isTest)
        .neq('id', contactId);
      
      unsetPrimaryQuery = addOrganizationFilter(unsetPrimaryQuery, userRole, userOrgId);
      await unsetPrimaryQuery;
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    if (req.body.full_name !== undefined) updateData.full_name = req.body.full_name;
    if (req.body.role_title !== undefined) updateData.role_title = req.body.role_title;
    if (req.body.phone !== undefined) updateData.phone = req.body.phone;
    if (req.body.whatsapp !== undefined) updateData.whatsapp = req.body.whatsapp;
    if (req.body.email !== undefined) updateData.email = req.body.email;
    if (req.body.is_primary !== undefined) updateData.is_primary = req.body.is_primary;
    if (req.body.is_active !== undefined) updateData.is_active = req.body.is_active;

    let updateQuery = supabase
      .from('contacts')
      .update(updateData)
      .eq('id', contactId);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: contact, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('Error updating contact:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update contact',
    });
  }
});

//Delete contact
router.delete('/:id/contacts/:contactId', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: companyId, contactId } = req.params;

    //Check if contact exists and belongs to user's organization
    let contactCheckQuery = supabase
      .from('contacts')
      .select('id')
      .eq('id', contactId)
      .eq('company_id', companyId)
      .eq('is_test', isTest);
    
    contactCheckQuery = addOrganizationFilter(contactCheckQuery, userRole, userOrgId);
    const { data: existingContact, error: fetchError } = await contactCheckQuery.single();

    if (fetchError || !existingContact) {
      return res.status(404).json({
        success: false,
        error: 'Contact not found',
      });
    }

    let deleteQuery = supabase
      .from('contacts')
      .delete()
      .eq('id', contactId);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Contact deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting contact:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete contact',
    });
  }
});

export default router;

