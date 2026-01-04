-- Migration: Create Database Functions and Triggers for Workflow Automation
-- 
-- Requirements:
-- - Auto-create Shipment from Purchase Deal when won
-- - Auto-create Sales Order from Sale Deal when won
-- - Auto-create Shipment Lines from Deal Lines
-- - Auto-create Shipments from Sales Order when finalized
-- - Auto-create Invoice from Sales Order when finalized
-- - Auto-create Bill from Purchase Deal when won
-- - Auto-transition Shipment Status when all bales received
-- - Cost Allocation Function
-- - Deal Editability Check Function

-- ============================================================================
-- STEP 1: Auto-create Shipment from Purchase Deal
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_create_shipment_from_purchase_deal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  new_shipment_id uuid;
  deal_company_id uuid;
  deal_warehouse_id uuid;
  deal_org_id uuid;
  deal_created_by uuid;
  shipment_display_number text;
BEGIN
  -- Only process when deal stage changes to 'won' and deal_type is 'purchase'
  IF NEW.stage = 'won' AND NEW.deal_type = 'purchase' AND (OLD.stage IS NULL OR OLD.stage != 'won') THEN
    
    -- Get deal information
    SELECT company_id, organization_id, created_by INTO deal_company_id, deal_org_id, deal_created_by
    FROM public.deals WHERE id = NEW.id;
    
    -- Get warehouse from first deal line (if exists)
    SELECT warehouse_id INTO deal_warehouse_id
    FROM public.deal_lines
    WHERE deal_id = NEW.id
    LIMIT 1;
    
    -- Generate display number
    SELECT public.generate_display_number('SHIP', deal_org_id, NEW.is_test) INTO shipment_display_number;
    
    -- Create shipment
    INSERT INTO public.shipments (
      deal_id,
      company_id,
      warehouse_id,
      direction,
      status,
      organization_id,
      display_number,
      is_test,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      NEW.id,
      deal_company_id,
      deal_warehouse_id,
      'inbound',
      'planned',
      deal_org_id,
      shipment_display_number,
      NEW.is_test,
      deal_created_by,
      now(),
      now()
    )
    RETURNING id INTO new_shipment_id;
    
    -- Create shipment lines from deal lines
    INSERT INTO public.shipment_lines (
      shipment_id,
      deal_line_id,
      sku_id,
      quantity,
      planned_quantity,
      received_count,
      organization_id,
      is_test,
      created_by,
      created_at,
      updated_at
    )
    SELECT 
      new_shipment_id,
      dl.id,
      dl.sku_id,
      dl.quantity,
      dl.quantity, -- planned_quantity = deal line quantity
      0, -- received_count starts at 0
      dl.organization_id,
      dl.is_test,
      dl.created_by,
      now(),
      now()
    FROM public.deal_lines dl
    WHERE dl.deal_id = NEW.id;
    
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_auto_create_shipment_from_purchase_deal
  AFTER UPDATE OF stage ON public.deals
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_shipment_from_purchase_deal();

-- ============================================================================
-- STEP 2: Auto-create Sales Order from Sale Deal
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_create_sales_order_from_sale_deal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  new_sales_order_id uuid;
  deal_company_id uuid;
  deal_warehouse_id uuid;
  deal_org_id uuid;
  deal_created_by uuid;
  order_display_number text;
BEGIN
  -- Only process when deal stage changes to 'won' and deal_type is 'sale'
  IF NEW.stage = 'won' AND NEW.deal_type = 'sale' AND (OLD.stage IS NULL OR OLD.stage != 'won') THEN
    
    -- Get deal information
    SELECT company_id, organization_id, created_by INTO deal_company_id, deal_org_id, deal_created_by
    FROM public.deals WHERE id = NEW.id;
    
    -- Get warehouse from first deal line (if exists)
    SELECT warehouse_id INTO deal_warehouse_id
    FROM public.deal_lines
    WHERE deal_id = NEW.id
    LIMIT 1;
    
    -- Generate display number
    SELECT public.generate_display_number('SO', deal_org_id, NEW.is_test) INTO order_display_number;
    
    -- Create sales order
    INSERT INTO public.sales_orders (
      deal_id,
      company_id,
      warehouse_id,
      status,
      organization_id,
      display_number,
      is_test,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      NEW.id,
      deal_company_id,
      deal_warehouse_id,
      'draft',
      deal_org_id,
      order_display_number,
      NEW.is_test,
      deal_created_by,
      now(),
      now()
    )
    RETURNING id INTO new_sales_order_id;
    
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_auto_create_sales_order_from_sale_deal
  AFTER UPDATE OF stage ON public.deals
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_sales_order_from_sale_deal();

-- ============================================================================
-- STEP 3: Auto-create Shipment Lines from Deal Lines
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_shipment_lines_from_deal_lines()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  related_shipment_id uuid;
  existing_shipment_line_id uuid;
  has_received_bales boolean;
BEGIN
  -- Find related shipment for this deal
  SELECT id INTO related_shipment_id
  FROM public.shipments
  WHERE deal_id = (SELECT deal_id FROM public.deal_lines WHERE id = COALESCE(NEW.id, OLD.id))
    AND direction = 'inbound'
  LIMIT 1;
  
  -- Only proceed if shipment exists
  IF related_shipment_id IS NOT NULL THEN
    
    -- Check if any bales have been received for this deal line
    SELECT EXISTS(
      SELECT 1 FROM public.bales 
      WHERE deal_line_id = COALESCE(NEW.id, OLD.id)
    ) INTO has_received_bales;
    
    -- Only sync if no bales have been received
    IF NOT has_received_bales THEN
      
      IF TG_OP = 'INSERT' THEN
        -- Create new shipment line
        INSERT INTO public.shipment_lines (
          shipment_id,
          deal_line_id,
          sku_id,
          quantity,
          planned_quantity,
          received_count,
          organization_id,
          is_test,
          created_by,
          created_at,
          updated_at
        ) VALUES (
          related_shipment_id,
          NEW.id,
          NEW.sku_id,
          NEW.quantity,
          NEW.quantity, -- planned_quantity = deal line quantity
          0, -- received_count starts at 0
          NEW.organization_id,
          NEW.is_test,
          NEW.created_by,
          now(),
          now()
        );
        
      ELSIF TG_OP = 'UPDATE' THEN
        -- Update existing shipment line
        UPDATE public.shipment_lines
        SET 
          sku_id = NEW.sku_id,
          quantity = NEW.quantity,
          planned_quantity = NEW.quantity,
          updated_at = now()
        WHERE deal_line_id = NEW.id;
        
      ELSIF TG_OP = 'DELETE' THEN
        -- Delete shipment line (only if no bales received)
        DELETE FROM public.shipment_lines
        WHERE deal_line_id = OLD.id;
      END IF;
      
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trigger_sync_shipment_lines_from_deal_lines
  AFTER INSERT OR UPDATE OR DELETE ON public.deal_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_shipment_lines_from_deal_lines();

-- ============================================================================
-- STEP 4: Auto-create Shipments from Sales Order
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_create_shipments_from_sales_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  new_shipment_id uuid;
  shipment_display_number text;
  sales_order_org_id uuid;
  sales_order_created_by uuid;
  sales_order_warehouse_id uuid;
  sales_order_company_id uuid;
  sales_order_deal_id uuid;
  sales_order_shipping_address text;
  sales_order_shipping_city text;
  sales_order_shipping_country text;
  sales_order_shipping_postal_code text;
BEGIN
  -- Only process when sales order status changes to 'finalized'
  IF NEW.status = 'finalized' AND (OLD.status IS NULL OR OLD.status != 'finalized') THEN
    
    -- Get sales order information
    SELECT organization_id, created_by, warehouse_id, company_id, deal_id,
           shipping_address, shipping_city, shipping_country, shipping_postal_code
    INTO sales_order_org_id, sales_order_created_by, sales_order_warehouse_id, 
         sales_order_company_id, sales_order_deal_id,
         sales_order_shipping_address, sales_order_shipping_city, 
         sales_order_shipping_country, sales_order_shipping_postal_code
    FROM public.sales_orders WHERE id = NEW.id;
    
    -- Create one shipment for the entire sales order
    -- (Future enhancement: group by shipping address if addresses are added to lines)
    
    -- Generate display number
    SELECT public.generate_display_number('SHIP', sales_order_org_id, NEW.is_test) INTO shipment_display_number;
    
    -- Create shipment
    INSERT INTO public.shipments (
      sales_order_id,
      deal_id,
      company_id,
      warehouse_id,
      direction,
      status,
      shipping_address,
      shipping_city,
      shipping_country,
      shipping_postal_code,
      organization_id,
      display_number,
      is_test,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      NEW.id,
      sales_order_deal_id,
      sales_order_company_id,
      sales_order_warehouse_id,
      'outbound',
      'planned',
      sales_order_shipping_address,
      sales_order_shipping_city,
      sales_order_shipping_country,
      sales_order_shipping_postal_code,
      sales_order_org_id,
      shipment_display_number,
      NEW.is_test,
      sales_order_created_by,
      now(),
      now()
    )
    RETURNING id INTO new_shipment_id;
    
    -- Create shipment lines from all sales order lines
    INSERT INTO public.shipment_lines (
      shipment_id,
      deal_line_id,
      sku_id,
      bale_id,
      quantity,
      planned_quantity,
      received_count,
      organization_id,
      is_test,
      created_by,
      created_at,
      updated_at
    )
    SELECT 
      new_shipment_id,
      sol.deal_line_id,
      sol.sku_id,
      sol.bale_id,
      1, -- quantity per line (one bale per line)
      1, -- planned_quantity
      0, -- received_count (not applicable for outbound, but set to 0)
      sol.organization_id,
      sol.is_test,
      sol.created_by,
      now(),
      now()
    FROM public.sales_order_lines sol
    WHERE sol.sales_order_id = NEW.id;
    
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_auto_create_shipments_from_sales_order
  AFTER UPDATE OF status ON public.sales_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_shipments_from_sales_order();

-- ============================================================================
-- STEP 5: Auto-create Invoice from Sales Order
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_create_invoice_from_sales_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  invoice_display_number text;
  sales_order_org_id uuid;
  sales_order_created_by uuid;
  sales_order_deal_id uuid;
BEGIN
  -- Only process when sales order status changes to 'finalized'
  IF NEW.status = 'finalized' AND (OLD.status IS NULL OR OLD.status != 'finalized') THEN
    
    -- Get sales order information
    SELECT organization_id, created_by, deal_id
    INTO sales_order_org_id, sales_order_created_by, sales_order_deal_id
    FROM public.sales_orders WHERE id = NEW.id;
    
    -- Generate display number
    SELECT public.generate_display_number('INV', sales_order_org_id, NEW.is_test) INTO invoice_display_number;
    
    -- Create invoice (if it doesn't already exist)
    INSERT INTO public.invoices (
      sales_order_id,
      deal_id,
      display_number,
      subtotal_amount,
      service_fee_amount,
      vat_amount,
      total_amount,
      currency_code,
      fx_rate_id,
      total_reporting_currency,
      status,
      payment_status,
      payment_method,
      organization_id,
      is_test,
      created_by,
      created_at,
      updated_at
    )
    SELECT 
      NEW.id,
      sales_order_deal_id,
      invoice_display_number,
      COALESCE(NEW.subtotal_amount, 0),
      COALESCE(NEW.service_fee_amount, 0),
      COALESCE(NEW.vat_amount, 0),
      COALESCE(NEW.total_amount, 0),
      COALESCE(NEW.currency_code, 'KES'),
      NEW.fx_rate_id,
      NEW.total_reporting_currency,
      'draft',
      'unpaid',
      NEW.payment_method,
      sales_order_org_id,
      NEW.is_test,
      sales_order_created_by,
      now(),
      now()
    WHERE NOT EXISTS (
      SELECT 1 FROM public.invoices WHERE sales_order_id = NEW.id
    );
    
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_auto_create_invoice_from_sales_order
  AFTER UPDATE OF status ON public.sales_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_invoice_from_sales_order();

-- ============================================================================
-- STEP 6: Auto-create Bill from Purchase Deal
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_create_bill_from_purchase_deal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  new_bill_id uuid;
  deal_company_id uuid;
  deal_org_id uuid;
  deal_created_by uuid;
  bill_display_number text;
  bill_number text;
  related_shipment_id uuid;
BEGIN
  -- Only process when deal stage changes to 'won' and deal_type is 'purchase'
  IF NEW.stage = 'won' AND NEW.deal_type = 'purchase' AND (OLD.stage IS NULL OR OLD.stage != 'won') THEN
    
    -- Get deal information
    SELECT company_id, organization_id, created_by INTO deal_company_id, deal_org_id, deal_created_by
    FROM public.deals WHERE id = NEW.id;
    
    -- Find related shipment
    SELECT id INTO related_shipment_id
    FROM public.shipments
    WHERE deal_id = NEW.id
    LIMIT 1;
    
    -- Generate display number
    SELECT public.generate_display_number('BILL', deal_org_id, NEW.is_test) INTO bill_display_number;
    
    -- Use display_number as bill_number for consistency
    bill_number := bill_display_number;
    
    -- Create bill
    INSERT INTO public.bills (
      bill_number,
      company_id,
      shipment_id,
      issue_date,
      amount,
      currency_code,
      status,
      organization_id,
      display_number,
      is_test,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      bill_number,
      deal_company_id,
      related_shipment_id,
      CURRENT_DATE,
      0, -- Amount will be calculated from bill lines
      COALESCE(
        (SELECT default_supply_currency FROM public.app_settings WHERE organization_id = deal_org_id LIMIT 1),
        'KES'
      ),
      'draft',
      deal_org_id,
      bill_display_number,
      NEW.is_test,
      deal_created_by,
      now(),
      now()
    )
    RETURNING id INTO new_bill_id;
    
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for bill creation
CREATE TRIGGER trigger_auto_create_bill_from_purchase_deal
  AFTER UPDATE OF stage ON public.deals
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_bill_from_purchase_deal();

-- ============================================================================
-- STEP 7: Auto-transition Shipment Status
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_and_transition_shipment_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  shipment_rec RECORD;
  all_lines_received boolean;
BEGIN
  -- Get shipment information
  SELECT s.id, s.direction, s.status
  INTO shipment_rec
  FROM public.shipments s
  JOIN public.shipment_lines sl ON s.id = sl.shipment_id
  WHERE sl.id = COALESCE(NEW.id, OLD.id);
  
  -- Only process for inbound shipments
  IF shipment_rec.direction = 'inbound' AND shipment_rec.status IN ('planned', 'in_transit', 'receiving') THEN
    
    -- Check if all lines have received_count = planned_quantity
    SELECT NOT EXISTS(
      SELECT 1 FROM public.shipment_lines
      WHERE shipment_id = shipment_rec.id
        AND received_count < planned_quantity
    ) INTO all_lines_received;
    
    -- Auto-transition to 'received' if all bales received
    IF all_lines_received THEN
      UPDATE public.shipments
      SET status = 'received', updated_at = now()
      WHERE id = shipment_rec.id;
    END IF;
    
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trigger_check_and_transition_shipment_status
  AFTER INSERT OR UPDATE OF received_count ON public.shipment_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.check_and_transition_shipment_status();

-- ============================================================================
-- STEP 8: Cost Allocation Function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.allocate_shipment_costs_to_bales(shipment_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  total_weight numeric;
  total_cost numeric;
  bale_rec RECORD;
  bale_cost numeric;
  reporting_currency text;
  fx_rate_value numeric;
BEGIN
  -- Get total shipment weight and cost
  SELECT 
    COALESCE(SUM(b.bale_weight_kg), 0),
    COALESCE(
      (COALESCE(s.freight_cost_amount, 0) * 
       CASE WHEN s.freight_cost_currency != COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
            THEN COALESCE((SELECT value FROM public.daily_fx_rates WHERE currency_code = s.freight_cost_currency AND rate_date <= CURRENT_DATE ORDER BY rate_date DESC LIMIT 1), 1)
            ELSE 1 END) +
      (COALESCE(s.duty_cost_amount, 0) * 
       CASE WHEN s.duty_cost_currency != COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
            THEN COALESCE((SELECT value FROM public.daily_fx_rates WHERE currency_code = s.duty_cost_currency AND rate_date <= CURRENT_DATE ORDER BY rate_date DESC LIMIT 1), 1)
            ELSE 1 END) +
      (COALESCE(s.clearing_cost_amount, 0) * 
       CASE WHEN s.clearing_cost_currency != COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
            THEN COALESCE((SELECT value FROM public.daily_fx_rates WHERE currency_code = s.clearing_cost_currency AND rate_date <= CURRENT_DATE ORDER BY rate_date DESC LIMIT 1), 1)
            ELSE 1 END) +
      (COALESCE(s.port_fees_amount, 0) * 
       CASE WHEN s.port_fees_currency != COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
            THEN COALESCE((SELECT value FROM public.daily_fx_rates WHERE currency_code = s.port_fees_currency AND rate_date <= CURRENT_DATE ORDER BY rate_date DESC LIMIT 1), 1)
            ELSE 1 END) +
      (COALESCE(s.local_transport_cost_amount, 0) * 
       CASE WHEN s.local_transport_cost_currency != COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
            THEN COALESCE((SELECT value FROM public.daily_fx_rates WHERE currency_code = s.local_transport_cost_currency AND rate_date <= CURRENT_DATE ORDER BY rate_date DESC LIMIT 1), 1)
            ELSE 1 END),
      0
    ),
    COALESCE((SELECT default_reporting_currency FROM public.app_settings WHERE organization_id = s.organization_id LIMIT 1), 'USD')
  INTO total_weight, total_cost, reporting_currency
  FROM public.shipments s
  LEFT JOIN public.bales b ON b.shipment_id = s.id
  WHERE s.id = shipment_id_param
  GROUP BY s.id, s.organization_id;
  
  -- Only allocate if there's weight and cost
  IF total_weight > 0 AND total_cost > 0 THEN
    
    -- Allocate costs to each bale proportionally by weight
    FOR bale_rec IN
      SELECT b.id, b.bale_weight_kg, b.organization_id
      FROM public.bales b
      WHERE b.shipment_id = shipment_id_param
        AND b.bale_weight_kg IS NOT NULL
        AND b.bale_weight_kg > 0
    LOOP
      
      -- Calculate cost for this bale: (bale_weight / total_weight) * total_cost
      bale_cost := (bale_rec.bale_weight_kg / total_weight) * total_cost;
      
      -- Update bale landed cost
      UPDATE public.bales
      SET 
        landed_cost_reporting_currency = bale_cost,
        updated_at = now()
      WHERE id = bale_rec.id;
      
    END LOOP;
    
  END IF;
END;
$$;

-- ============================================================================
-- STEP 9: Deal Editability Check Function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.can_edit_deal(deal_id_param uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  has_active_shipment boolean;
BEGIN
  -- Check if any related shipment has status that prevents editing
  SELECT EXISTS(
    SELECT 1 FROM public.shipments
    WHERE deal_id = deal_id_param
      AND status IN ('in_transit', 'receiving', 'received', 'closed')
  ) INTO has_active_shipment;
  
  -- Also check if sales order is finalized
  IF EXISTS(
    SELECT 1 FROM public.sales_orders
    WHERE deal_id = deal_id_param
      AND status = 'finalized'
  ) THEN
    RETURN false;
  END IF;
  
  -- Return false if there's an active shipment, true otherwise
  RETURN NOT has_active_shipment;
END;
$$;

