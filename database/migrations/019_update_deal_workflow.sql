-- Migration: Update Deal Stages and Add Missing Fields
-- 
-- Requirements:
-- - Update deals.stage CHECK constraint to support new workflow stages
-- - Add missing fields to deal_lines, shipments, shipment_lines, bales, sales_orders, sales_order_lines
-- - Create bill_lines table
-- - Add indexes for performance
-- - Enable RLS and create policies for bill_lines
--
-- Important Note: No operational data exists (no deals, sales orders, invoices, bills, containers, bales, inventory, etc.).
-- Only master data exists (warehouses, companies, SKUs, reports, app settings, profiles, currencies, organizations).
-- Therefore: No data migration scripts needed, fields can be NOT NULL where appropriate.

-- ============================================================================
-- STEP 1: Update Deal Stages
-- ============================================================================

-- Drop existing CHECK constraint on deals.stage
ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_stage_check;

-- Add new CHECK constraint with updated values
ALTER TABLE public.deals ADD CONSTRAINT deals_stage_check 
  CHECK (stage = ANY (ARRAY['planned'::text, 'proposal'::text, 'negotiation'::text, 'won'::text, 'lost'::text]));

-- Update default value from 'lead' to 'planned'
ALTER TABLE public.deals ALTER COLUMN stage SET DEFAULT 'planned';

-- ============================================================================
-- STEP 2: Add Missing Fields to Deal Lines
-- ============================================================================

ALTER TABLE public.deal_lines ADD COLUMN IF NOT EXISTS planned_bale_weight_kg numeric;

-- ============================================================================
-- STEP 3: Add Missing Fields to Shipments
-- ============================================================================

-- Sales order link (nullable for inbound shipments)
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS sales_order_id uuid REFERENCES public.sales_orders(id) ON DELETE SET NULL;

-- Cost fields
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS freight_cost_amount numeric;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS freight_cost_currency text CHECK (freight_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text]));
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS duty_cost_amount numeric;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS duty_cost_currency text CHECK (duty_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text]));
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS clearing_cost_amount numeric;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS clearing_cost_currency text CHECK (clearing_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text]));
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS port_fees_amount numeric;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS port_fees_currency text CHECK (port_fees_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text]));
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS local_transport_cost_amount numeric;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS local_transport_cost_currency text CHECK (local_transport_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text]));

-- Shipping address fields
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_address text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_city text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_country text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_postal_code text;

-- Update shipments.status CHECK constraint
ALTER TABLE public.shipments DROP CONSTRAINT IF EXISTS shipments_status_check;
ALTER TABLE public.shipments ADD CONSTRAINT shipments_status_check 
  CHECK (status = ANY (ARRAY['planned'::text, 'in_transit'::text, 'receiving'::text, 'received'::text, 'closed'::text, 'delivered'::text, 'cancelled'::text]));

-- ============================================================================
-- STEP 4: Add Missing Fields to Shipment Lines
-- ============================================================================

-- planned_quantity: NOT NULL, represents planned quantity from deal line
ALTER TABLE public.shipment_lines ADD COLUMN IF NOT EXISTS planned_quantity integer NOT NULL DEFAULT 0;

-- received_count: NOT NULL, tracks how many bales have been received
ALTER TABLE public.shipment_lines ADD COLUMN IF NOT EXISTS received_count integer NOT NULL DEFAULT 0;

-- ============================================================================
-- STEP 5: Add Missing Fields to Bales
-- ============================================================================

ALTER TABLE public.bales ADD COLUMN IF NOT EXISTS deal_line_id uuid REFERENCES public.deal_lines(id) ON DELETE SET NULL;
ALTER TABLE public.bales ADD COLUMN IF NOT EXISTS shipment_id uuid REFERENCES public.shipments(id) ON DELETE SET NULL;
ALTER TABLE public.bales ADD COLUMN IF NOT EXISTS shipment_line_id uuid REFERENCES public.shipment_lines(id) ON DELETE SET NULL;
ALTER TABLE public.bales ADD COLUMN IF NOT EXISTS planned_bale_weight_kg numeric;

-- Note: container_id and lot_id fields remain for backward compatibility but should not be used for new records

-- ============================================================================
-- STEP 6: Add Missing Fields to Sales Orders
-- ============================================================================

-- deal_id: UNIQUE, 1-to-1 relationship with deals
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS deal_id uuid REFERENCES public.deals(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_orders_deal_id_unique ON public.sales_orders(deal_id) WHERE deal_id IS NOT NULL;

-- Shipping address fields
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS shipping_address text;
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS shipping_city text;
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS shipping_country text;
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS shipping_postal_code text;

-- ============================================================================
-- STEP 7: Add Missing Fields to Sales Order Lines
-- ============================================================================

ALTER TABLE public.sales_order_lines ADD COLUMN IF NOT EXISTS deal_line_id uuid REFERENCES public.deal_lines(id) ON DELETE SET NULL;

-- ============================================================================
-- STEP 8: Create Bill Lines Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bill_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id uuid NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  line_number integer NOT NULL,
  description text NOT NULL,
  amount numeric NOT NULL,
  currency_code text CHECK (currency_code = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- Constraints
  CONSTRAINT bill_lines_bill_id_line_number_unique UNIQUE(bill_id, line_number)
);

-- ============================================================================
-- STEP 9: Create Indexes for Performance
-- ============================================================================

-- Shipment lines indexes
CREATE INDEX IF NOT EXISTS idx_shipment_lines_deal_line_id ON public.shipment_lines(deal_line_id);
CREATE INDEX IF NOT EXISTS idx_shipment_lines_planned_quantity ON public.shipment_lines(planned_quantity);

-- Bales indexes
CREATE INDEX IF NOT EXISTS idx_bales_deal_line_id ON public.bales(deal_line_id);
CREATE INDEX IF NOT EXISTS idx_bales_shipment_id ON public.bales(shipment_id);
CREATE INDEX IF NOT EXISTS idx_bales_shipment_line_id ON public.bales(shipment_line_id);

-- Sales order lines indexes
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_deal_line_id ON public.sales_order_lines(deal_line_id);

-- Shipments indexes
CREATE INDEX IF NOT EXISTS idx_shipments_sales_order_id ON public.shipments(sales_order_id);

-- Bill lines indexes
CREATE INDEX IF NOT EXISTS idx_bill_lines_bill_id ON public.bill_lines(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_lines_organization_id ON public.bill_lines(organization_id);

-- ============================================================================
-- STEP 10: Enable Row Level Security (RLS) for bill_lines
-- ============================================================================

ALTER TABLE public.bill_lines ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 11: Create RLS policies for bill_lines
-- ============================================================================

-- Policy: Users can view bill_lines for their organization
CREATE POLICY "Users can view bill_lines for their organization"
  ON public.bill_lines
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Accountant', 'Viewer', 'Warehouse Staff')
    )
  );

-- Policy: Administrators, Managers, Super Administrators, and Warehouse Staff can create bill_lines
CREATE POLICY "Admins, Managers, and Warehouse Staff can create bill_lines"
  ON public.bill_lines
  FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Warehouse Staff')
    )
  );

-- Policy: Administrators and Managers can update bill_lines
CREATE POLICY "Admins and Managers can update bill_lines"
  ON public.bill_lines
  FOR UPDATE
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator')
    )
  );

-- Policy: Only Administrators and Super Administrators can delete bill_lines
CREATE POLICY "Only Admins can delete bill_lines"
  ON public.bill_lines
  FOR DELETE
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Super Administrator')
    )
  );

-- ============================================================================
-- STEP 12: Create update_updated_at_column trigger for bill_lines
-- ============================================================================

-- Function should already exist from migration 017, but create if not exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Add trigger for bill_lines
CREATE TRIGGER trigger_bill_lines_updated_at
  BEFORE UPDATE ON public.bill_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

