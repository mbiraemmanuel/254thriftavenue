-- Migration: Create invoices table and invoice_payments table
-- 
-- Requirements:
-- - Invoice links to sales_order_id (required, 1-to-1 relationship)
-- - Invoice links to deal_id (for reference)
-- - Invoice can reference multiple Shipments (via invoice_shipments junction table)
-- - Invoice status: draft → sent → paid → cancelled
-- - Invoice has its own payment_status and payment_method
-- - Display number: INV-ORGCODE-YEAR-00001
-- - Separate invoice number sequence per organization and year

-- ============================================================================
-- STEP 1: Create invoices table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_number text NOT NULL, -- Will be set via generate_display_number function
  sales_order_id uuid NOT NULL UNIQUE REFERENCES public.sales_orders(id) ON DELETE RESTRICT,
  deal_id uuid REFERENCES public.deals(id) ON DELETE SET NULL, -- For reference
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  
  -- Financial fields (copied from sales_order, but can be overridden)
  subtotal_amount numeric NOT NULL DEFAULT 0,
  service_fee_amount numeric DEFAULT 0,
  vat_amount numeric DEFAULT 0,
  total_amount numeric NOT NULL DEFAULT 0,
  currency_code text NOT NULL DEFAULT 'KES' CHECK (currency_code = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  total_reporting_currency numeric,
  
  -- Status fields
  status text NOT NULL DEFAULT 'draft' CHECK (status = ANY (ARRAY['draft'::text, 'sent'::text, 'partial'::text, 'paid'::text, 'cancelled'::text])),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status = ANY (ARRAY['unpaid'::text, 'partial'::text, 'paid'::text])),
  payment_method text CHECK (payment_method = ANY (ARRAY['cash'::text, 'mpesa'::text, 'bank_transfer'::text, 'credit'::text, 'cheque'::text])),
  
  -- Additional fields
  notes text,
  invoice_footer_text text, -- Can inherit from app_settings or override
  
  -- Standard fields
  is_test boolean NOT NULL DEFAULT false,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- Constraints
  CONSTRAINT invoices_display_number_org_unique UNIQUE(organization_id, display_number),
  CONSTRAINT invoices_total_amount_check CHECK (total_amount >= 0),
  CONSTRAINT invoices_subtotal_amount_check CHECK (subtotal_amount >= 0)
);

-- ============================================================================
-- STEP 2: Create invoice_shipments junction table (many-to-many)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.invoice_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(invoice_id, shipment_id) -- Prevent duplicate links
);

-- ============================================================================
-- STEP 3: Create invoice_payments table for payment tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.invoice_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  payment_amount numeric NOT NULL CHECK (payment_amount > 0),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL CHECK (payment_method = ANY (ARRAY['cash'::text, 'mpesa'::text, 'bank_transfer'::text, 'credit'::text, 'cheque'::text])),
  payment_reference text, -- Transaction ID, cheque number, etc.
  notes text,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- STEP 4: Create indexes for performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_invoices_sales_order_id ON public.invoices(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_deal_id ON public.invoices(deal_id);
CREATE INDEX IF NOT EXISTS idx_invoices_organization_id ON public.invoices(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoices_display_number ON public.invoices(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_payment_status ON public.invoices(payment_status);
CREATE INDEX IF NOT EXISTS idx_invoices_issue_date ON public.invoices(issue_date);
CREATE INDEX IF NOT EXISTS idx_invoices_is_test ON public.invoices(is_test);

CREATE INDEX IF NOT EXISTS idx_invoice_shipments_invoice_id ON public.invoice_shipments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_shipments_shipment_id ON public.invoice_shipments(shipment_id);
CREATE INDEX IF NOT EXISTS idx_invoice_shipments_organization_id ON public.invoice_shipments(organization_id);

CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON public.invoice_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_organization_id ON public.invoice_payments(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_payment_date ON public.invoice_payments(payment_date);

-- ============================================================================
-- STEP 5: Enable Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_payments ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 6: Create RLS policies for invoices
-- ============================================================================

-- Policy: Users can view invoices for their organization
-- View: Managers, Admins, Super Admins, Accountants, Viewers, Warehouse Staff
CREATE POLICY "Users can view invoices for their organization"
  ON public.invoices
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Accountant', 'Viewer', 'Warehouse Staff')
    )
  );

-- Policy: Managers, Admins, Super Admins, and Warehouse Staff can create invoices
CREATE POLICY "Admins, Managers, and Warehouse Staff can create invoices"
  ON public.invoices
  FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Warehouse Staff')
    )
  );

-- Policy: Administrators and Managers can update invoices
CREATE POLICY "Admins and Managers can update invoices"
  ON public.invoices
  FOR UPDATE
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator')
    )
  );

-- Policy: Only Administrators and Super Administrators can delete invoices
CREATE POLICY "Only Admins can delete invoices"
  ON public.invoices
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
-- STEP 7: Create RLS policies for invoice_shipments
-- ============================================================================

-- Policy: Users can view invoice_shipments for their organization
CREATE POLICY "Users can view invoice_shipments for their organization"
  ON public.invoice_shipments
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Policy: Administrators and Managers can manage invoice_shipments
CREATE POLICY "Admins and Managers can manage invoice_shipments"
  ON public.invoice_shipments
  FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator')
    )
  );

-- ============================================================================
-- STEP 8: Create RLS policies for invoice_payments
-- ============================================================================

-- Policy: Users can view invoice_payments for their organization
CREATE POLICY "Users can view invoice_payments for their organization"
  ON public.invoice_payments
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Policy: Administrators and Managers can create invoice_payments
CREATE POLICY "Admins and Managers can create invoice_payments"
  ON public.invoice_payments
  FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Accountant')
    )
  );

-- Policy: Administrators and Managers can update invoice_payments
CREATE POLICY "Admins and Managers can update invoice_payments"
  ON public.invoice_payments
  FOR UPDATE
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('Administrator', 'Manager', 'Super Administrator', 'Accountant')
    )
  );

-- Policy: Only Administrators and Super Administrators can delete invoice_payments
CREATE POLICY "Only Admins can delete invoice_payments"
  ON public.invoice_payments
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
-- STEP 9: Create function to auto-update invoice payment_status based on payments
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_invoice_payment_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  invoice_total numeric;
  total_paid numeric;
  new_payment_status text;
BEGIN
  -- Get invoice total
  SELECT total_amount INTO invoice_total
  FROM public.invoices
  WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  
  -- Calculate total paid
  SELECT COALESCE(SUM(payment_amount), 0) INTO total_paid
  FROM public.invoice_payments
  WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  
  -- Determine new payment status
  IF total_paid = 0 THEN
    new_payment_status := 'unpaid';
  ELSIF total_paid >= invoice_total THEN
    new_payment_status := 'paid';
  ELSE
    new_payment_status := 'partial';
  END IF;
  
  -- Update invoice payment_status
  UPDATE public.invoices
  SET 
    payment_status = new_payment_status,
    status = CASE 
      WHEN new_payment_status = 'paid' AND status = 'sent' THEN 'paid'
      WHEN new_payment_status = 'partial' AND status = 'sent' THEN 'partial'
      ELSE status
    END,
    updated_at = now()
  WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Create triggers to auto-update payment status
CREATE TRIGGER trigger_update_invoice_payment_status_on_insert
  AFTER INSERT ON public.invoice_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_invoice_payment_status();

CREATE TRIGGER trigger_update_invoice_payment_status_on_update
  AFTER UPDATE ON public.invoice_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_invoice_payment_status();

CREATE TRIGGER trigger_update_invoice_payment_status_on_delete
  AFTER DELETE ON public.invoice_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_invoice_payment_status();

-- ============================================================================
-- STEP 10: Create function to auto-transition invoice status from draft to sent
-- ============================================================================
-- This will be called when Sales Order is finalized (via backend logic)

-- Note: The auto-transition from draft → sent when Sales Order is finalized
-- should be handled in the backend route that finalizes sales orders.
-- This is a helper function that can be called from the backend.

CREATE OR REPLACE FUNCTION public.auto_send_invoice_on_order_finalize(invoice_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  UPDATE public.invoices
  SET 
    status = 'sent',
    updated_at = now()
  WHERE id = invoice_id_param
    AND status = 'draft';
END;
$$;

-- ============================================================================
-- STEP 11: Create update_updated_at_column function (if it doesn't exist)
-- ============================================================================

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

-- ============================================================================
-- STEP 12: Add updated_at triggers
-- ============================================================================

CREATE TRIGGER trigger_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_invoice_payments_updated_at
  BEFORE UPDATE ON public.invoice_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

