import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';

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

/**
 * Allocate shipment costs to bales based on weight
 * This function calls the database function to perform the allocation
 * 
 * @param shipmentId - The ID of the shipment to allocate costs for
 * @returns Promise<void>
 */
export async function allocateShipmentCosts(shipmentId: string): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    
    const { error } = await supabase.rpc('allocate_shipment_costs_to_bales', {
      shipment_id_param: shipmentId,
    });
    
    if (error) {
      throw new Error(`Failed to allocate costs: ${error.message}`);
    }
  } catch (error: any) {
    console.error('Error allocating shipment costs:', error);
    throw error;
  }
}

/**
 * Recalculate cost allocation for a shipment
 * This is useful when costs are updated retroactively
 * 
 * @param shipmentId - The ID of the shipment to recalculate costs for
 * @returns Promise<void>
 */
export async function recalculateShipmentCosts(shipmentId: string): Promise<void> {
  return allocateShipmentCosts(shipmentId);
}

